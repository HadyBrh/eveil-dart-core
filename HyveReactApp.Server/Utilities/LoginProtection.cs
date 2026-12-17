using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Utilities
{
    // Failed sign-in protection (Settings → Sign-in & security → Failed sign-in protection).
    //
    //  • Account lock — after N wrong passwords / sign-in codes the account is locked for a while.
    //    Locks escalate when they repeat within 24 h (15 min → 1 h → 24 h by default). A lock is
    //    always temporary (a permanent one would let anyone lock a customer out) and is lifted by a
    //    successful password reset or by an admin (Users → Unlock).
    //  • Wrong codes — after N wrong tries a code is cancelled and a new one must be requested.
    //  • IP block — too many failed sign-ins from one IP (any accounts) blocks that IP for a while.
    //
    // Everything is recorded in the login audit (results Locked / BlockedIp), which is also where
    // the IP failures are counted. 0 in a setting turns that rule off.
    public interface ILoginProtection
    {
        Task<ProtectionSettings> SettingsAsync();
        // IP block check (and trigger). Returns the minutes left when the caller's IP is blocked.
        Task<int?> IpBlockedMinutesAsync(LoginContext context);
        // Minutes left on an account lock, null when not locked.
        int? LockedMinutes(ApplicationUser user);
        // A wrong password / sign-in code for this account. Returns the lock minutes when this
        // failure locked the account.
        Task<int?> RegisterFailureAsync(ApplicationUser user, string reason, LoginContext context);
        // Successful sign-in or password reset: clear the failure counter and any lock.
        Task ResetAsync(ApplicationUser user);
        // A wrong code was typed. Returns true when the code has now been cancelled.
        Task<bool> RegisterWrongCodeAsync(Guid userId, VerificationType type);
    }

    public record ProtectionSettings(int MaxFailed, int LockMinutes, bool Escalate, int MaxWrongCode,
        int IpMaxFailed, int IpWindowMinutes, int IpBlockMinutes, bool NotifyOwner);

    public class LoginProtection : ILoginProtection
    {
        public const string ReasonAccountLocked = "Account locked";
        public const string ReasonIpBlocked = "IP blocked";

        private readonly AppDbContext _db;
        private readonly UserManager<ApplicationUser> _users;
        private readonly IHttpContextAccessor _http;
        private readonly ILoginAuditUtility _audit;
        private readonly IConfiguration _config;
        private ProtectionSettings _settings;

        public LoginProtection(AppDbContext db, UserManager<ApplicationUser> users, IHttpContextAccessor http, ILoginAuditUtility audit, IConfiguration config)
        {
            _db = db;
            _users = users;
            _http = http;
            _audit = audit;
            _config = config;
        }

        private string Ip => _http.HttpContext?.Connection.RemoteIpAddress?.ToString();

        public async Task<ProtectionSettings> SettingsAsync()
        {
            if (_settings != null) return _settings;
            var s = await _db.Settings.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.DateCreated)
                .Select(x => new ProtectionSettings(x.LockoutMaxFailedAttempts, x.LockoutMinutes, x.LockoutEscalate, x.MaxWrongCodeAttempts,
                    x.IpMaxFailedAttempts, x.IpWindowMinutes, x.IpBlockMinutes, x.NotifyOnLockout))
                .FirstOrDefaultAsync();
            return _settings = s ?? new ProtectionSettings(5, 15, true, 5, 20, 15, 15, true);
        }

        public async Task<int?> IpBlockedMinutesAsync(LoginContext context)
        {
            var s = await SettingsAsync();
            var ip = Ip;
            if (string.IsNullOrWhiteSpace(ip) || s.IpMaxFailed <= 0 || s.IpBlockMinutes <= 0) return null;
            var now = DateTime.UtcNow;

            // An active block (started by the trigger record, not extended by rejected tries).
            var blockSince = now.AddMinutes(-s.IpBlockMinutes);
            var started = await _db.LoginAudits.AsNoTracking()
                .Where(a => a.IPAddress == ip && a.Result == LoginResult.BlockedIp && a.FailureReason == ReasonIpBlocked && a.DateCreated >= blockSince)
                .OrderByDescending(a => a.DateCreated).Select(a => (DateTime?)a.DateCreated).FirstOrDefaultAsync();
            if (started is DateTime st) return MinutesLeft(st.AddMinutes(s.IpBlockMinutes), now);

            // Too many failures in the window → start a block now.
            var windowSince = now.AddMinutes(-Math.Max(1, s.IpWindowMinutes));
            var failures = await _db.LoginAudits.AsNoTracking()
                .CountAsync(a => a.IPAddress == ip && a.Result == LoginResult.Failed && a.DateCreated >= windowSince);
            if (failures < s.IpMaxFailed) return null;

            await _audit.LogAsync(null, ip, LoginResult.BlockedIp, ReasonIpBlocked, _http.HttpContext, context);
            return s.IpBlockMinutes;
        }

        public int? LockedMinutes(ApplicationUser user)
        {
            if (user?.LockoutEnd is not DateTimeOffset end) return null;
            var now = DateTime.UtcNow;
            return end.UtcDateTime > now ? MinutesLeft(end.UtcDateTime, now) : null;
        }

        public async Task<int?> RegisterFailureAsync(ApplicationUser user, string reason, LoginContext context)
        {
            var s = await SettingsAsync();
            await _audit.LogAsync(user.Id, user.UserName, LoginResult.Failed, reason, _http.HttpContext, context);
            if (s.MaxFailed <= 0 || s.LockMinutes <= 0) return null;

            user.AccessFailedCount++;
            if (user.AccessFailedCount < s.MaxFailed)
            {
                await _users.UpdateAsync(user);
                return null;
            }

            // Lock. Repeated locks within 24 h get longer: base → max(base, 60) → 24 h.
            var now = DateTime.UtcNow;
            var minutes = s.LockMinutes;
            if (s.Escalate)
            {
                var since = now.AddHours(-24);
                var recentLocks = await _db.LoginAudits.AsNoTracking()
                    .CountAsync(a => a.UserId == user.Id && a.Result == LoginResult.Locked && a.FailureReason == ReasonAccountLocked && a.DateCreated >= since);
                minutes = recentLocks switch { 0 => s.LockMinutes, 1 => Math.Max(s.LockMinutes, 60), _ => Math.Max(s.LockMinutes, 24 * 60) };
            }
            user.AccessFailedCount = 0;
            user.LockoutEnd = new DateTimeOffset(now.AddMinutes(minutes), TimeSpan.Zero);
            await _users.UpdateAsync(user);
            await _audit.LogAsync(user.Id, user.UserName, LoginResult.Locked, ReasonAccountLocked, _http.HttpContext, context);

            if (s.NotifyOwner) await NotifyOwnerAsync(user, minutes);
            return minutes;
        }

        public async Task ResetAsync(ApplicationUser user)
        {
            if (user.AccessFailedCount == 0 && user.LockoutEnd == null) return;
            user.AccessFailedCount = 0;
            user.LockoutEnd = null;
            await _users.UpdateAsync(user);
        }

        public async Task<bool> RegisterWrongCodeAsync(Guid userId, VerificationType type)
        {
            var s = await SettingsAsync();
            var code = await _db.VerificationCodes
                .Where(x => x.UserId == userId && x.Type == type && !x.IsUsed && x.ExpireAt > DateTime.UtcNow)
                .OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
            if (code == null) return false;
            code.FailedAttempts++;
            var cancelled = s.MaxWrongCode > 0 && code.FailedAttempts >= s.MaxWrongCode;
            if (cancelled) code.IsUsed = true;
            await _db.SaveChangesAsync();
            return cancelled;
        }

        // "Someone tried to sign in…" — through SecurityAlerts (e-mail and phone).
        private async Task NotifyOwnerAsync(ApplicationUser user, int minutes)
        {
            try
            {
                                var ar = SecurityAlerts.Lang() == "ar";
                var app = _config["SettingName"] ?? "Hyve App";
                var name = string.IsNullOrWhiteSpace(user.FirstName) ? (user.FullName ?? "").Split(' ')[0] : user.FirstName;
                var span = minutes >= 60 ? (ar ? $"{minutes / 60} ساعة" : $"{minutes / 60} hour{(minutes >= 120 ? "s" : "")}") : (ar ? $"{minutes} دقيقة" : $"{minutes} minutes");
                var body = ar
                    ? $"مرحباً {name}،\n\nحاول أحدهم تسجيل الدخول إلى حسابك في {app} عدة مرات بكلمة مرور خاطئة، لذا أوقفنا تسجيل الدخول مؤقتاً لمدة {span}.\n\nإذا كنت أنت، انتظر قليلاً أو أعد تعيين كلمة المرور. إذا لم تكن أنت، ننصحك بتغيير كلمة المرور.\n\n{app}"
                    : $"Hello {name},\n\nSomeone tried to sign in to your {app} account several times with a wrong password, so we paused sign-in for {span}.\n\nIf it was you, wait a little or reset your password. If it wasn't you, we recommend changing your password.\n\n{app}";
                var email = user.Email != null && user.Email.Contains('@') && !user.Email.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ? user.Email : null;
                var phone = string.IsNullOrWhiteSpace(user.PhoneNumberWithCode) ? user.PhoneNumberE164 : user.PhoneNumberWithCode;
                if (string.IsNullOrWhiteSpace(phone) && email == null) return;
                var link = AppLinks.LoginLink();
                var label = AppLinks.OpenAppLabel(ar ? "ar" : "en", app);
                if (link != null) body = body.Replace($"\n\n{app}", $"\n\n{label}: {link}\n\n{app}");
                SecurityAlerts.Enqueue(new SecurityAlert
                {
                    ToPhone = phone, ToEmail = email, Language = ar ? "ar" : "en",
                    Subject = ar ? $"تنبيه أمني · {app}" : $"Security alert · {app}",
                    Body = body,
                    LinkUrl = link, LinkLabel = link == null ? null : label,
                });
                await _db.SaveChangesAsync();
            }
            catch { /* a notice must never break sign-in */ }
        }

        private static int MinutesLeft(DateTime endUtc, DateTime nowUtc) => Math.Max(1, (int)Math.Ceiling((endUtc - nowUtc).TotalMinutes));
    }
}
