using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.Utilities;
using Microsoft.EntityFrameworkCore;
using NodaTime;
using System.Net.Mail;

namespace HyveReactApp.Helpers
{
    // Sends the scheduled dashboard e-mails (DashboardReport).
    // Runs in the background, wakes up every few minutes and sends every enabled report whose
    // NextRunUtc has passed, then works out its next time. A failure is written to LastStatus
    // (shown in the UI) and never stops the loop.
    public class DashboardReportService : BackgroundService
    {
        public const int MaxRecipients = 20;
        public static readonly string[] Frequencies = { "daily", "weekly", "monthly" };
        private static readonly TimeSpan Tick = TimeSpan.FromMinutes(5);

        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<DashboardReportService> _log;

        public DashboardReportService(IServiceScopeFactory scopes, ILogger<DashboardReportService> log)
        {
            _scopes = scopes;
            _log = log;
        }

        protected override async Task ExecuteAsync(CancellationToken stop)
        {
            // Let the app finish starting (migrations, seeding) first.
            try { await Task.Delay(TimeSpan.FromSeconds(30), stop); } catch (OperationCanceledException) { return; }

            // One-time repair: reports saved with the time zone's display label ("(UTC+02:00) Beirut")
            // instead of an IANA id ran on UTC. Give them the real id and recompute the next run.
            try
            {
                using var scope = _scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var siteTz = SiteSettingCache.GetTimeZoneId();
                var bad = (await db.DashboardReports.Where(r => !r.IsDeleted).ToListAsync(stop))
                    .Where(r => string.IsNullOrWhiteSpace(r.TimeZoneId) || NodaTime.DateTimeZoneProviders.Tzdb.GetZoneOrNull(r.TimeZoneId) == null).ToList();
                foreach (var r in bad)
                {
                    r.TimeZoneId = siteTz;
                    if (!r.IsDisabled) r.NextRunUtc = NextRun(r, DateTime.UtcNow);
                }
                if (bad.Count > 0) { await db.SaveChangesAsync(stop); _log.LogInformation("Fixed the time zone of {Count} scheduled reports", bad.Count); }
            }
            catch (Exception ex) { _log.LogWarning(ex, "Could not check report time zones"); }

            while (!stop.IsCancellationRequested)
            {
                try
                {
                    await SendDueAsync(stop);
                }
                catch (Exception ex)
                {
                    _log.LogError(ex, "Scheduled dashboard reports failed");
                }
                try { await Task.Delay(Tick, stop); } catch (OperationCanceledException) { return; }
            }
        }

        private async Task SendDueAsync(CancellationToken stop)
        {
            var now = DateTime.UtcNow;
            List<Guid> due;
            using (var scope = _scopes.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                // Reports saved without a time yet: give them one
                var unscheduled = await db.DashboardReports.Where(r => !r.IsDeleted && !r.IsDisabled && r.NextRunUtc == null).ToListAsync(stop);
                foreach (var r in unscheduled) r.NextRunUtc = NextRun(r, now);
                if (unscheduled.Count > 0) await db.SaveChangesAsync(stop);

                due = await db.DashboardReports
                    .Where(r => !r.IsDeleted && !r.IsDisabled && r.NextRunUtc != null && r.NextRunUtc <= now)
                    .Select(r => r.Id).ToListAsync(stop);
            }
            foreach (var id in due)
            {
                if (stop.IsCancellationRequested) return;
                using var scope = _scopes.CreateScope();
                await SendAsync(scope.ServiceProvider, id, scheduled: true);
            }
        }

        // Sends one report now. scheduled = move it to its next time afterwards ("Send now" doesn't).
        public static async Task<(bool Ok, string Status)> SendAsync(IServiceProvider sp, Guid reportId, bool scheduled)
        {
            var db = sp.GetRequiredService<AppDbContext>();
            var config = sp.GetRequiredService<IConfiguration>();
            var mailer = sp.GetRequiredService<IEmailUtility>();

            var r = await db.DashboardReports.FirstOrDefaultAsync(x => x.Id == reportId && !x.IsDeleted);
            if (r == null) return (false, "Report not found");

            bool ok = false;
            string status;
            try
            {
                var to = ParseRecipients(r.Recipients, out var bad);
                if (to.Count == 0) status = "No valid recipients";
                else
                {
                    var zone = DashboardReportRenderer.Zone(r.TimeZoneId);
                    var (fromUtc, toUtc) = RangeFor(r, DateTime.UtcNow);
                    var data = await DashboardReportBuilder.BuildAsync(db, fromUtc, toUtc);
                    var appName = config["SettingName"] ?? "Hyve App";
                    var html = DashboardReportRenderer.EmailHtml(data, r.Name, appName, r.Language, zone, DashboardUrl(config), r.AttachExcel);
                    var subject = $"{r.Name} · {DashboardReportRenderer.RangeText(fromUtc, toUtc, zone, r.Language)}";

                    List<EmailAttachment> files = null;
                    if (r.AttachExcel)
                    {
                        var bytes = DashboardReportRenderer.Workbook(data, r.Name, r.Language, zone);
                        files = new() { new EmailAttachment(FileName(r.Name, fromUtc, toUtc, zone), bytes) };
                    }

                    await mailer.SendAsync(to, subject, html, files);
                    ok = true;
                    status = $"Sent to {to.Count} {(to.Count == 1 ? "recipient" : "recipients")}" + (bad.Count > 0 ? $" ({bad.Count} invalid address(es) skipped)" : "");
                }
            }
            catch (Exception ex)
            {
                status = "Failed: " + ex.Message;
            }

            if (ok) r.LastSentUtc = DateTime.UtcNow;
            r.LastOk = ok;
            r.LastStatus = status.Length > 300 ? status[..300] : status;
            if (scheduled) r.NextRunUtc = NextRun(r, DateTime.UtcNow);
            await db.SaveChangesAsync();
            return (ok, status);
        }

        public static string FileName(string name, DateTime fromUtc, DateTime toUtc, DateTimeZone zone)
        {
            var safe = new string((name ?? "Dashboard").Select(c => char.IsLetterOrDigit(c) || c == '-' || c == '_' ? c : '-').ToArray()).Trim('-');
            if (string.IsNullOrEmpty(safe)) safe = "Dashboard";
            var a = DashboardReportRenderer.ToLocal(fromUtc, zone).ToString("yyyy-MM-dd");
            var b = DashboardReportRenderer.ToLocal(toUtc.AddTicks(-1), zone).ToString("yyyy-MM-dd");
            return $"{safe}_{a}{(a == b ? "" : "_to_" + b)}.xlsx";
        }

        private static string DashboardUrl(IConfiguration config)
        {
            var host = config["AppUrl"];
            if (string.IsNullOrWhiteSpace(host)) return null;
            if (!host.StartsWith("http", StringComparison.OrdinalIgnoreCase)) host = "https://" + host;
            return host.TrimEnd('/') + "/dashboard";
        }

        // What a report covers, in the owner's time zone:
        //   daily = yesterday · weekly = the 7 days before the send day · monthly = last calendar month
        public static (DateTime FromUtc, DateTime ToUtc) RangeFor(DashboardReport r, DateTime nowUtc)
        {
            var zone = DashboardReportRenderer.Zone(r.TimeZoneId);
            var today = Instant.FromDateTimeUtc(DateTime.SpecifyKind(nowUtc, DateTimeKind.Utc)).InZone(zone).Date;
            LocalDate from, to;
            switch (r.Frequency)
            {
                case "weekly": from = today.PlusDays(-7); to = today; break;
                case "monthly":
                    to = new LocalDate(today.Year, today.Month, 1);
                    from = to.PlusMonths(-1);
                    break;
                default: from = today.PlusDays(-1); to = today; break;
            }
            return (zone.AtStartOfDay(from).ToDateTimeUtc(), zone.AtStartOfDay(to).ToDateTimeUtc());
        }

        // The next send time strictly after fromUtc.
        public static DateTime? NextRun(DashboardReport r, DateTime fromUtc) =>
            NextRun(r.Frequency, r.DayOfWeek, r.DayOfMonth, r.SendAtMinutes, r.TimeZoneId, fromUtc);

        public static DateTime? NextRun(string frequency, int dayOfWeek, int dayOfMonth, int sendAtMinutes, string timeZoneId, DateTime fromUtc)
        {
            var r = new DashboardReport { Frequency = frequency, DayOfWeek = dayOfWeek, DayOfMonth = dayOfMonth, SendAtMinutes = sendAtMinutes, TimeZoneId = timeZoneId };
            var zone = DashboardReportRenderer.Zone(r.TimeZoneId);
            var now = Instant.FromDateTimeUtc(DateTime.SpecifyKind(fromUtc, DateTimeKind.Utc));
            var local = now.InZone(zone).LocalDateTime;
            var at = LocalTime.FromMinutesSinceMidnight(Math.Clamp(r.SendAtMinutes, 0, 1439));
            for (int i = 0; i <= 62; i++)
            {
                var day = local.Date.PlusDays(i);
                bool match = r.Frequency switch
                {
                    "weekly" => (int)day.DayOfWeek % 7 == Math.Clamp(r.DayOfWeek, 0, 6), // NodaTime: Monday=1 … Sunday=7
                    "monthly" => day.Day == Math.Clamp(r.DayOfMonth, 1, 28),
                    _ => true,
                };
                if (!match) continue;
                var when = zone.AtLeniently(day + at).ToInstant();
                if (when > now) return when.ToDateTimeUtc();
            }
            return null;
        }

        public static List<string> ParseRecipients(string raw, out List<string> invalid)
        {
            invalid = new List<string>();
            var ok = new List<string>();
            foreach (var part in (raw ?? "").Split(new[] { ',', ';', '\n', '\r', ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries))
            {
                var e = part.Trim();
                if (ok.Contains(e, StringComparer.OrdinalIgnoreCase) || invalid.Contains(e, StringComparer.OrdinalIgnoreCase)) continue;
                try
                {
                    var m = new MailAddress(e);
                    if (m.Address.Equals(e, StringComparison.OrdinalIgnoreCase) && e.Split('@')[1].Contains('.')) ok.Add(e);
                    else invalid.Add(e);
                }
                catch { invalid.Add(e); }
            }
            return ok.Take(MaxRecipients).ToList();
        }
    }
}
