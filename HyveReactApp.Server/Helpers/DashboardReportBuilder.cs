using HyveReactApp.Enums;
using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Helpers
{
    // The numbers behind a dashboard report / Excel export for one period [FromUtc, ToUtc),
    // compared with the period of the same length just before it.
    // Generic platform activity: users, sign-ins, sessions and data changes.
    public static class DashboardReportBuilder
    {
        public class Metric
        {
            public decimal Value { get; set; }
            public decimal Previous { get; set; }
            public double? ChangePct => Previous == 0 ? null : (double)((Value - Previous) / Math.Abs(Previous)) * 100.0;
        }

        public class Row
        {
            public string Label { get; set; }
            public int Count { get; set; }
        }

        public class UserLine
        {
            public DateTime DateUtc { get; set; }
            public string Name { get; set; }
            public string Email { get; set; }
            public string Phone { get; set; }
            public string Roles { get; set; }
        }

        public class SignInLine
        {
            public DateTime DateUtc { get; set; }
            public string UserName { get; set; }
            public string Result { get; set; }
            public string Reason { get; set; }
            public string IpAddress { get; set; }
            public string Device { get; set; }
        }

        public class Data
        {
            public DateTime FromUtc { get; set; }
            public DateTime ToUtc { get; set; }
            public DateTime GeneratedUtc { get; set; }

            public Metric NewUsers { get; set; }
            public Metric SignIns { get; set; }
            public Metric FailedSignIns { get; set; }
            public Metric ActiveUsers { get; set; }
            public Metric AuditChanges { get; set; }

            // Snapshots at the time of sending (not period-bound)
            public int TotalUsers { get; set; }
            public int DisabledUsers { get; set; }
            public int ActiveSessions { get; set; }

            public List<Row> UsersByRole { get; set; } = new();
            public List<Row> SignInsByResult { get; set; } = new();
            public List<Row> TopChangedEntities { get; set; } = new();
            public List<UserLine> NewUserLines { get; set; } = new();
            public List<SignInLine> FailedSignInLines { get; set; } = new();
        }

        public static bool IsFailure(LoginResult r) => r == LoginResult.Failed || r == LoginResult.Locked || r == LoginResult.BlockedIp;

        public static async Task<Data> BuildAsync(AppDbContext db, DateTime fromUtc, DateTime toUtc)
        {
            var span = toUtc - fromUtc;
            var prevFrom = fromUtc - span;
            var now = DateTime.UtcNow;

            var logins = await db.LoginAudits.AsNoTracking()
                .Where(l => l.DateCreated >= prevFrom && l.DateCreated < toUtc)
                .Select(l => new { l.UserId, l.UserName, l.Result, l.FailureReason, l.IPAddress, l.Browser, l.OS, l.DeviceType, l.DateCreated })
                .ToListAsync();

            var audits = await db.AuditLogs.AsNoTracking()
                .Where(a => a.CreatedAt >= prevFrom && a.CreatedAt < toUtc)
                .Select(a => new { a.TableName, a.CreatedAt })
                .ToListAsync();

            var users = await db.ApplicationUsers.AsNoTracking()
                .Where(u => !u.IsDeleted)
                .Select(u => new
                {
                    u.Id, u.FullName, u.Email, u.PhoneNumberWithCode, u.IsDisabled, u.DateCreated,
                    Roles = u.UserRoles.Select(r => r.Role.Name).ToList(),
                })
                .ToListAsync();

            var activeSessions = await db.UserSessions.AsNoTracking()
                .CountAsync(s => s.RevokedUtc == null && s.AbsoluteExpiresUtc > now);

            bool InCur(DateTime d) => d >= fromUtc && d < toUtc;
            bool InPrev(DateTime d) => d >= prevFrom && d < fromUtc;
            Metric M(Func<Func<DateTime, bool>, decimal> f) => new Metric { Value = f(InCur), Previous = f(InPrev) };

            var data = new Data
            {
                FromUtc = fromUtc,
                ToUtc = toUtc,
                GeneratedUtc = now,
                NewUsers = M(w => users.Count(u => w(u.DateCreated))),
                SignIns = M(w => logins.Count(l => l.Result == LoginResult.Success && w(l.DateCreated))),
                FailedSignIns = M(w => logins.Count(l => IsFailure(l.Result) && w(l.DateCreated))),
                ActiveUsers = M(w => logins.Where(l => l.Result == LoginResult.Success && l.UserId != null && w(l.DateCreated)).Select(l => l.UserId).Distinct().Count()),
                AuditChanges = M(w => audits.Count(a => w(a.CreatedAt))),
                TotalUsers = users.Count,
                DisabledUsers = users.Count(u => u.IsDisabled),
                ActiveSessions = activeSessions,
            };

            data.UsersByRole = users
                .SelectMany(u => u.Roles.Count == 0 ? new List<string> { "—" } : u.Roles)
                .GroupBy(r => r)
                .Select(g => new Row { Label = g.Key, Count = g.Count() })
                .OrderByDescending(r => r.Count).ToList();

            var periodLogins = logins.Where(l => InCur(l.DateCreated)).ToList();
            data.SignInsByResult = periodLogins.GroupBy(l => l.Result)
                .Select(g => new Row { Label = g.Key.GetDescription(), Count = g.Count() })
                .OrderByDescending(r => r.Count).ToList();

            data.TopChangedEntities = audits.Where(a => InCur(a.CreatedAt)).GroupBy(a => a.TableName ?? "—")
                .Select(g => new Row { Label = g.Key, Count = g.Count() })
                .OrderByDescending(r => r.Count).Take(10).ToList();

            data.NewUserLines = users.Where(u => InCur(u.DateCreated)).OrderByDescending(u => u.DateCreated)
                .Select(u => new UserLine
                {
                    DateUtc = u.DateCreated,
                    Name = u.FullName,
                    Email = u.Email,
                    Phone = u.PhoneNumberWithCode,
                    Roles = string.Join(", ", u.Roles),
                }).ToList();

            data.FailedSignInLines = periodLogins.Where(l => IsFailure(l.Result)).OrderByDescending(l => l.DateCreated)
                .Select(l => new SignInLine
                {
                    DateUtc = l.DateCreated,
                    UserName = l.UserName,
                    Result = l.Result.GetDescription(),
                    Reason = l.FailureReason,
                    IpAddress = l.IPAddress,
                    Device = string.Join(" · ", new[] { l.DeviceType, l.OS, l.Browser }.Where(x => !string.IsNullOrWhiteSpace(x))),
                }).ToList();

            return data;
        }
    }
}
