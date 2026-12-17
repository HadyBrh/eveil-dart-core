using HyveReactApp.Controllers;
using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers.Custom
{
    // Read-only analytics aggregation for the admin dashboard.
    // One endpoint returns every headline metric, trend series and recent-activity
    // feed the dashboard needs, so the client makes a single round-trip.
    // Generic platform metrics: users, sign-ins, sessions and data changes.
    [Route("api/[controller]")]
    [ApiController]
    public class DashboardController : BaseController
    {
        public DashboardController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("GetDashboard")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> GetDashboard([FromBody] DashboardQuery query)
        {
            try
            {
                int days = (query?.Days is int d && d > 0 && d <= 366) ? d : 30;

                var now = DateTime.UtcNow;
                var windowStart = now.AddDays(-days);
                var prevWindowStart = now.AddDays(-days * 2);

                // ---- Pull the minimal columns we need into memory, then aggregate ----
                var users = await _appDbContext.ApplicationUsers
                    .Where(u => !u.IsDeleted)
                    .Select(u => new
                    {
                        u.Id,
                        u.FullName,
                        u.Email,
                        u.PhoneNumberWithCode,
                        u.IsDisabled,
                        u.DateCreated,
                        Roles = u.UserRoles.Select(r => r.Role.Name).ToList(),
                    })
                    .ToListAsync();

                var logins = await _appDbContext.LoginAudits
                    .Where(l => !l.IsDeleted && l.DateCreated >= prevWindowStart)
                    .Select(l => new { l.UserId, l.Result, l.DateCreated })
                    .ToListAsync();

                var auditCounts = await _appDbContext.AuditLogs
                    .Where(a => a.CreatedAt >= prevWindowStart)
                    .Select(a => a.CreatedAt)
                    .ToListAsync();

                int activeSessions = await _appDbContext.UserSessions
                    .CountAsync(s => s.RevokedUtc == null && s.AbsoluteExpiresUtc > now);

                int totalAddresses = await _appDbContext.ItemAddresses
                    .CountAsync(a => !a.IsDeleted);

                bool InCur(DateTime t) => t >= windowStart;
                bool InPrev(DateTime t) => t >= prevWindowStart && t < windowStart;
                static bool Failed(LoginResult r) => DashboardReportBuilder.IsFailure(r);

                int ActiveUsers(Func<DateTime, bool> w) => logins
                    .Where(l => l.Result == LoginResult.Success && l.UserId != null && w(l.DateCreated))
                    .Select(l => l.UserId).Distinct().Count();

                // ================= KPIs (period-over-period) =================
                var kpis = new
                {
                    NewUsers = Kpi(users.Count(u => InCur(u.DateCreated)), users.Count(u => InPrev(u.DateCreated))),
                    ActiveUsers = Kpi(ActiveUsers(InCur), ActiveUsers(InPrev)),
                    SignIns = Kpi(logins.Count(l => l.Result == LoginResult.Success && InCur(l.DateCreated)), logins.Count(l => l.Result == LoginResult.Success && InPrev(l.DateCreated))),
                    FailedSignIns = Kpi(logins.Count(l => Failed(l.Result) && InCur(l.DateCreated)), logins.Count(l => Failed(l.Result) && InPrev(l.DateCreated))),
                    AuditChanges = Kpi(auditCounts.Count(InCur), auditCounts.Count(InPrev)),
                };

                // ================= Headline counts (right now) =================
                var counts = new
                {
                    TotalUsers = users.Count,
                    EnabledUsers = users.Count(u => !u.IsDisabled),
                    DisabledUsers = users.Count(u => u.IsDisabled),
                    ActiveSessions = activeSessions,
                    TotalAddresses = totalAddresses,
                };

                // Charts group by the SITE's calendar day (Settings → time zone), not the UTC day.
                var siteToday = DateTimeUtility.SiteToday();
                DateTime LocalDay(DateTime utc) => DateTimeUtility.ConvertUtcToLocal(utc).Date;
                var loginDays = logins.Where(l => InCur(l.DateCreated)).Select(l => new { l.Result, Day = LocalDay(l.DateCreated) }).ToList();
                var userDays = users.Where(u => InCur(u.DateCreated)).Select(u => LocalDay(u.DateCreated)).ToList();

                // ================= Daily sign-ins / new users trend =================
                var activityTrend = Enumerable.Range(0, days)
                    .Select(i => siteToday.AddDays(-(days - 1 - i)))
                    .Select(day => new
                    {
                        Date = day.ToString("yyyy-MM-dd"),
                        SignIns = loginDays.Count(l => l.Day == day && l.Result == LoginResult.Success),
                        Failed = loginDays.Count(l => l.Day == day && Failed(l.Result)),
                        NewUsers = userDays.Count(x => x == day),
                    })
                    .ToList();

                // ================= Breakdowns =================
                var usersByRole = users
                    .SelectMany(u => u.Roles.Count == 0 ? new List<string> { "None" } : u.Roles)
                    .GroupBy(r => r)
                    .Select(g => new { Role = g.Key, Count = g.Count() })
                    .OrderByDescending(x => x.Count)
                    .ToList();

                var signInsByResult = logins
                    .Where(l => InCur(l.DateCreated))
                    .GroupBy(l => l.Result)
                    .Select(g => new { Result = g.Key.ToString(), Label = g.Key.GetDescription(), Count = g.Count() })
                    .OrderByDescending(x => x.Count)
                    .ToList();

                // ================= Recent feeds =================
                var recentUsers = users
                    .OrderByDescending(u => u.DateCreated)
                    .Take(8)
                    .Select(u => new
                    {
                        u.Id,
                        u.FullName,
                        u.Email,
                        Phone = u.PhoneNumberWithCode,
                        Roles = u.Roles,
                        u.IsDisabled,
                        Date = DateTimeUtility.Local(u.DateCreated),
                    })
                    .ToList();

                var failedRaw = await _appDbContext.LoginAudits
                    .Where(l => !l.IsDeleted && (l.Result == LoginResult.Failed || l.Result == LoginResult.Locked || l.Result == LoginResult.BlockedIp))
                    .OrderByDescending(l => l.DateCreated)
                    .Take(8)
                    .Select(l => new { l.UserName, l.Result, l.FailureReason, l.IPAddress, l.DeviceType, l.Browser, l.DateCreated })
                    .ToListAsync();
                var recentFailedSignIns = failedRaw.Select(l => new
                {
                    l.UserName,
                    Result = l.Result.ToString(),
                    ResultLabel = l.Result.GetDescription(),
                    Reason = l.FailureReason,
                    IpAddress = l.IPAddress,
                    Device = string.Join(" · ", new[] { l.DeviceType, l.Browser }.Where(x => !string.IsNullOrWhiteSpace(x))),
                    Date = DateTimeUtility.Local(l.DateCreated),
                }).ToList();

                var recentActivity = await _appDbContext.AuditLogs
                    .OrderByDescending(a => a.CreatedAt)
                    .Take(10)
                    .Select(a => new { a.TableName, a.Action, a.UserName, a.CreatedAt })
                    .ToListAsync();
                var recentActivityOut = recentActivity.Select(a => new { a.TableName, a.Action, a.UserName, Date = DateTimeUtility.Local(a.CreatedAt) }).ToList();

                return Ok(new
                {
                    GeneratedAt = DateTimeUtility.Local(now),
                    RangeDays = days,
                    Kpis = kpis,
                    Counts = counts,
                    ActivityTrend = activityTrend,
                    UsersByRole = usersByRole,
                    SignInsByResult = signInsByResult,
                    RecentUsers = recentUsers,
                    RecentFailedSignIns = recentFailedSignIns,
                    RecentActivity = recentActivityOut,
                });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        // Builds a { value, previous, changePct } tuple. changePct is null when there's no
        // baseline (previous == 0) so the client can show "new" rather than a bogus %.
        private static object Kpi(decimal current, decimal previous)
        {
            double? changePct = previous == 0 ? (double?)null : (double)((current - previous) / previous) * 100.0;
            return new { Value = current, Previous = previous, ChangePct = changePct };
        }
    }

    public class DashboardQuery
    {
        // Size of the trend window and the period-over-period comparison (days). Default 30.
        public int Days { get; set; } = 30;
    }
}
