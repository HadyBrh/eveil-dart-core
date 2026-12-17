using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Utilities
{
    public interface IVerificationUtility
    {
        Task<string> CreateVerificationCodeAsync(Guid userId, VerificationType type);
        Task<VerificationRateLimitResult> CheckRateLimitAsync(Guid userId, VerificationType type);
        // Seconds before another code may be requested (for the "Send a new code in 0:59" countdown):
        // at least ResendCooldownSeconds, longer when the next code would hit a limit.
        Task<int> ResendAfterSecondsAsync(Guid userId, VerificationType type);
    }

    public class VerificationUtility : IVerificationUtility
    {
        // Minimum wait between two codes (the resend countdown).
        public const int ResendCooldownSeconds = 60;

        private readonly AppDbContext _db;
        private readonly IHttpContextAccessor _http;

        public VerificationUtility(AppDbContext db, IHttpContextAccessor http)
        {
            _db = db;
            _http = http;
        }

        // The caller's IP (same source as the audit log).
        private string ClientIp => _http.HttpContext?.Connection.RemoteIpAddress?.ToString();

        public async Task<string> CreateVerificationCodeAsync(Guid userId, VerificationType type)
        {
            var code = AppHelper.GenerateVerificationCode();

            var model = new VerificationCode();
            model.Initialize();
            model.Index = await _db.VerificationCodes.CountAsync() + 1;
            model.Index += 1;
            model.UserId = userId;
            model.Code = code;
            model.Type = type;
            model.ExpireAt = DateTime.UtcNow.AddMinutes(10);
            model.IsUsed = false;
            model.IpAddress = ClientIp;

            _db.VerificationCodes.Add(model);
            await _db.SaveChangesAsync();

            return code;
        }

        // Limits come from Settings → Sign-in & security (0 = no limit for that window):
        //  • per account: codes of this type for this user;
        //  • per IP: every code requested from this IP address, for any account — stops one
        //    person from flooding many accounts (or many numbers with phone messages).
        public async Task<VerificationRateLimitResult> CheckRateLimitAsync(Guid userId, VerificationType type)
        {
            var now = DateTime.UtcNow;
            var s = await _db.Settings.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.DateCreated)
                .Select(x => new
                {
                    x.CodeLimitPer5Min, x.CodeLimitPerHour, x.CodeLimitPerDay,
                    x.CodeIpLimitPer5Min, x.CodeIpLimitPerHour, x.CodeIpLimitPerDay,
                }).FirstOrDefaultAsync();
            // No settings row yet → the original fixed limits.
            int u5 = s?.CodeLimitPer5Min ?? 3, u60 = s?.CodeLimitPerHour ?? 6, u24 = s?.CodeLimitPerDay ?? 10;
            int i5 = s?.CodeIpLimitPer5Min ?? 10, i60 = s?.CodeIpLimitPerHour ?? 30, i24 = s?.CodeIpLimitPerDay ?? 100;

            var since = now.AddHours(-24);
            var userTimes = await _db.VerificationCodes
                .Where(x => x.UserId == userId && x.Type == type && x.DateCreated >= since)
                .Select(x => x.DateCreated).ToListAsync();
            var blocked = Check(userTimes, now, u5, u60, u24);
            if (blocked != null) return blocked;

            var ip = ClientIp;
            if (!string.IsNullOrWhiteSpace(ip) && (i5 > 0 || i60 > 0 || i24 > 0))
            {
                var ipTimes = await _db.VerificationCodes
                    .Where(x => x.IpAddress == ip && x.DateCreated >= since)
                    .Select(x => x.DateCreated).ToListAsync();
                blocked = Check(ipTimes, now, i5, i60, i24);
                if (blocked != null) return blocked;
            }

            return new VerificationRateLimitResult { IsBlocked = false };
        }

        // Blocked when a window already holds `limit` codes. The exact wait is until the oldest of the
        // last `limit` codes leaves the window. The longest wait wins when several windows are full.
        private static VerificationRateLimitResult Check(List<DateTime> times, DateTime now, int per5Min, int perHour, int perDay)
        {
            var recent = times.OrderByDescending(t => t).ToList();
            VerificationRateLimitResult worst = null;
            void Window(int limit, TimeSpan size, string key)
            {
                if (limit <= 0) return;
                var inWindow = recent.Where(t => t >= now - size).ToList();
                if (inWindow.Count < limit) return;
                var wait = inWindow[limit - 1] + size - now;
                if (wait < TimeSpan.FromSeconds(1)) wait = TimeSpan.FromSeconds(1);
                if (worst == null || wait > worst.RetryAfter) worst = new VerificationRateLimitResult { IsBlocked = true, ErrorMessageKey = key, RetryAfter = wait };
            }
            Window(per5Min, TimeSpan.FromMinutes(5), "TOO_MANY_REQUESTS_5_MIN");
            Window(perHour, TimeSpan.FromHours(1), "TOO_MANY_REQUESTS_1_HOUR");
            Window(perDay, TimeSpan.FromHours(24), "TOO_MANY_REQUESTS_24_HOURS");
            return worst;
        }

        public async Task<int> ResendAfterSecondsAsync(Guid userId, VerificationType type)
        {
            var r = await CheckRateLimitAsync(userId, type);
            var wait = r.IsBlocked && r.RetryAfter is TimeSpan w ? (int)Math.Ceiling(w.TotalSeconds) : 0;
            return Math.Max(ResendCooldownSeconds, wait);
        }
    }
}
