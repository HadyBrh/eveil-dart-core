using HyveReactApp.Utilities;
using HyveReactApp.Helpers;
using HyveReactApp.Modules;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers.Custom
{
    // Dashboard exports: an Excel download of any period, and scheduled e-mail reports
    // (daily / weekly / monthly) sent by DashboardReportService.
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser,Admin")]
    public class DashboardReportsController : BaseController
    {
        private readonly IConfiguration _config;

        public DashboardReportsController(IServiceProvider provider, IConfiguration config) : base(provider)
        {
            _config = config;
        }

        private object Row(DashboardReport r) => new
        {
            r.Id, r.Name, r.OwnerName, IsMine = r.OwnerUserId == UserId, r.Frequency, r.DayOfWeek, r.DayOfMonth, r.SendAtMinutes,
            r.TimeZoneId, r.Language, r.Recipients, r.AttachExcel, IsEnabled = !r.IsDisabled,
            // Site time zone (Settings), as text.
            NextRunUtc = DateTimeUtility.Local(r.NextRunUtc), LastSentUtc = DateTimeUtility.Local(r.LastSentUtc), r.LastOk, r.LastStatus, DateCreated = DateTimeUtility.Local(r.DateCreated),
        };

        [HttpGet]
        public async Task<IActionResult> List()
        {
            var list = await _appDbContext.DashboardReports.AsNoTracking()
                .Where(r => !r.IsDeleted)
                .OrderBy(r => r.DateCreated)
                .ToListAsync();
            return Ok(list.Select(Row));
        }

        public class ReportModel
        {
            public Guid? Id { get; set; }
            public string Name { get; set; }
            public string Frequency { get; set; }
            public int DayOfWeek { get; set; }
            public int DayOfMonth { get; set; } = 1;
            public int SendAtMinutes { get; set; } = 8 * 60;
            public string TimeZoneId { get; set; }
            public string Language { get; set; }
            public string Recipients { get; set; }
            public bool AttachExcel { get; set; } = true;
            public bool IsEnabled { get; set; } = true;
        }

        [HttpPost("Save")]
        public async Task<IActionResult> Save([FromBody] ReportModel m)
        {
            if (m == null) return BadRequest(new { message = "Nothing to save." });
            var name = (m.Name ?? "").Trim();
            if (name.Length == 0) return BadRequest(new { message = "Give the report a name." });
            if (name.Length > 120) return BadRequest(new { message = "The name is too long (120 characters at most)." });
            if (!DashboardReportService.Frequencies.Contains(m.Frequency)) return BadRequest(new { message = "Pick daily, weekly or monthly." });

            var to = DashboardReportService.ParseRecipients(m.Recipients, out var bad);
            if (bad.Count > 0) return BadRequest(new { message = "Not a valid e-mail address: " + string.Join(", ", bad.Take(3)) + (bad.Count > 3 ? "…" : "") });
            if (to.Count == 0) return BadRequest(new { message = "Add at least one recipient." });
            var given = (m.Recipients ?? "").Split(new[] { ',', ';', '\n', '\r', ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries).Distinct(StringComparer.OrdinalIgnoreCase).Count();
            if (given > DashboardReportService.MaxRecipients) return BadRequest(new { message = $"At most {DashboardReportService.MaxRecipients} recipients." });

            var tz = string.IsNullOrWhiteSpace(m.TimeZoneId) ? null : m.TimeZoneId.Trim();
            if (tz != null && NodaTime.DateTimeZoneProviders.Tzdb.GetZoneOrNull(tz) == null) tz = null;
            tz ??= SiteSettingCache.GetTimeZoneId();

            DashboardReport r;
            if (m.Id is Guid id && id != Guid.Empty)
            {
                r = await _appDbContext.DashboardReports.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
                if (r == null) return NotFound(new { message = "Report not found." });
            }
            else
            {
                var me = await GetLoggedInUserAsync();
                r = new DashboardReport { OwnerUserId = UserId ?? Guid.Empty, OwnerName = me?.FullName ?? User?.Identity?.Name };
                r.Initialize();
                _appDbContext.DashboardReports.Add(r);
            }

            r.Name = name;
            r.Frequency = m.Frequency;
            r.DayOfWeek = Math.Clamp(m.DayOfWeek, 0, 6);
            r.DayOfMonth = Math.Clamp(m.DayOfMonth, 1, 28);
            r.SendAtMinutes = Math.Clamp(m.SendAtMinutes, 0, 1439);
            r.TimeZoneId = tz;
            r.Language = (m.Language ?? RequestLang).StartsWith("ar", StringComparison.OrdinalIgnoreCase) ? "ar" : "en";
            r.Recipients = string.Join(", ", to);
            r.AttachExcel = m.AttachExcel;
            r.IsDisabled = !m.IsEnabled;
            r.DateUpdated = DateTime.UtcNow;
            r.NextRunUtc = m.IsEnabled ? DashboardReportService.NextRun(r, DateTime.UtcNow) : null;

            await _appDbContext.SaveChangesAsync();
            return Ok(Row(r));
        }

        public class ToggleModel { public bool Enabled { get; set; } }

        [HttpPost("{id:guid}/Toggle")]
        public async Task<IActionResult> Toggle(Guid id, [FromBody] ToggleModel m)
        {
            var r = await _appDbContext.DashboardReports.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
            if (r == null) return NotFound(new { message = "Report not found." });
            r.IsDisabled = !(m?.Enabled ?? false);
            r.NextRunUtc = r.IsDisabled ? null : DashboardReportService.NextRun(r, DateTime.UtcNow);
            r.DateUpdated = DateTime.UtcNow;
            await _appDbContext.SaveChangesAsync();
            return Ok(Row(r));
        }

        [HttpPost("{id:guid}/Send")]
        public async Task<IActionResult> SendNow(Guid id)
        {
            var exists = await _appDbContext.DashboardReports.AnyAsync(x => x.Id == id && !x.IsDeleted);
            if (!exists) return NotFound(new { message = "Report not found." });
            var (ok, status) = await DashboardReportService.SendAsync(_provider, id, scheduled: false);
            var r = await _appDbContext.DashboardReports.AsNoTracking().FirstAsync(x => x.Id == id);
            return ok ? Ok(Row(r)) : BadRequest(new { message = status });
        }

        [HttpPost("{id:guid}/Delete")]
        public async Task<IActionResult> Delete(Guid id)
        {
            var r = await _appDbContext.DashboardReports.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
            if (r == null) return NotFound(new { message = "Report not found." });
            r.IsDeleted = true;
            r.NextRunUtc = null;
            r.DateUpdated = DateTime.UtcNow;
            await _appDbContext.SaveChangesAsync();
            return Ok(new { r.Id });
        }

        public class PreviewModel
        {
            public string Name { get; set; }
            public string Frequency { get; set; }
            public string TimeZoneId { get; set; }
            public string Language { get; set; }
            public bool AttachExcel { get; set; }
        }

        // The e-mail exactly as it would be sent right now (shown in the UI, nothing is sent).
        [HttpPost("Preview")]
        public async Task<IActionResult> Preview([FromBody] PreviewModel m)
        {
            var r = new DashboardReport { Frequency = DashboardReportService.Frequencies.Contains(m?.Frequency) ? m.Frequency : "weekly", TimeZoneId = m?.TimeZoneId };
            var zone = DashboardReportRenderer.Zone(r.TimeZoneId);
            var lang = (m?.Language ?? RequestLang).StartsWith("ar") ? "ar" : "en";
            var (fromUtc, toUtc) = DashboardReportService.RangeFor(r, DateTime.UtcNow);
            var data = await DashboardReportBuilder.BuildAsync(_appDbContext, fromUtc, toUtc);
            var name = string.IsNullOrWhiteSpace(m?.Name) ? "Dashboard report" : m.Name.Trim();
            var html = DashboardReportRenderer.EmailHtml(data, name, _config["SettingName"] ?? "Hyve App", lang, zone, null, m?.AttachExcel ?? false);
            return Ok(new
            {
                Html = html,
                Subject = $"{name} · {DashboardReportRenderer.RangeText(fromUtc, toUtc, zone, lang)}",
            });
        }

        public class ExportModel
        {
            // Either the last N days (ending now) or an explicit local date range (yyyy-MM-dd, inclusive).
            public int? Days { get; set; }
            public string From { get; set; }
            public string To { get; set; }
            public string TimeZoneId { get; set; }
            public string Language { get; set; }
        }

        // Excel workbook of the dashboard for a period: summary, orders, payments, breakdowns.
        [HttpPost("Export")]
        public async Task<IActionResult> Export([FromBody] ExportModel m)
        {
            var zone = DashboardReportRenderer.Zone(m?.TimeZoneId);
            var lang = (m?.Language ?? RequestLang).StartsWith("ar") ? "ar" : "en";
            DateTime fromUtc, toUtc;
            var pattern = NodaTime.Text.LocalDatePattern.Iso;
            if (m != null && pattern.Parse(m.From ?? "").Success && pattern.Parse(m.To ?? "").Success)
            {
                var a = pattern.Parse(m.From).Value;
                var b = pattern.Parse(m.To).Value;
                if (b < a) (a, b) = (b, a);
                if (NodaTime.Period.Between(a, b, NodaTime.PeriodUnits.Days).Days > 366) return BadRequest(new { message = "Pick a period of one year or less." });
                fromUtc = zone.AtStartOfDay(a).ToDateTimeUtc();
                toUtc = zone.AtStartOfDay(b.PlusDays(1)).ToDateTimeUtc();
            }
            else
            {
                int days = m?.Days is int d && d > 0 && d <= 366 ? d : 30;
                toUtc = DateTime.UtcNow;
                fromUtc = toUtc.AddDays(-days);
            }

            var data = await DashboardReportBuilder.BuildAsync(_appDbContext, fromUtc, toUtc);
            var title = lang == "ar" ? "تقرير لوحة التحكم" : "Dashboard report";
            var bytes = DashboardReportRenderer.Workbook(data, title, lang, zone);
            var fileName = DashboardReportService.FileName("Dashboard", fromUtc, toUtc, zone);
            return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName);
        }
    }
}
