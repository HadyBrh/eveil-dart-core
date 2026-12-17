using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Helpers
{
    // A password change asked for from a NEW sign-in (younger than Auth:NewSessionHours) waits
    // Auth:PasswordHoldHours: the owner gets a security alert with "Not me — cancel", and can also
    // cancel it from Profile on any device. Then it is applied (AccountMaintenanceService loop).
    // A password reset (forgot password, admin) cancels it.
    public static class PasswordChanges
    {
        public sealed class Created
        {
            public PasswordChangeRequest Request;
            public string CancelToken;
        }

        public static async Task<Created> CreateAsync(AppDbContext db, IConfiguration cfg, UserManager<ApplicationUser> users, ApplicationUser u,
            string newPassword, UserSession requester, string ip)
        {
            var now = DateTime.UtcNow;
            await CancelForUserAsync(db, u.Id, null); // one at a time: a new request replaces the old one
            var token = SessionRules.NewToken();
            var r = new PasswordChangeRequest
            {
                Id = Guid.NewGuid(),
                UserId = u.Id,
                SessionId = requester?.Id,
                DeviceName = requester?.DeviceName,
                Ip = ip,
                PasswordHash = users.PasswordHasher.HashPassword(u, newPassword),
                CancelTokenHash = SessionRules.Hash(token),
                CreatedUtc = now,
                AppliesAtUtc = now.Add(AuthSettings.PasswordHold(cfg)),
                Status = "Pending",
            };
            db.PasswordChangeRequests.Add(r);
            await db.SaveChangesAsync();

            var when = DateTimeUtility.Local(r.AppliesAtUtc);
            var where = $"{r.DeviceName ?? "?"}{(string.IsNullOrWhiteSpace(ip) ? "" : " · IP " + ip)} · {DateTimeUtility.Local(now)}";
            await Sessions.AlertAsync(db, cfg, u,
                (n, app) => $"Hello {n},\n\nSomeone asked to change the password of your {app} account from a new sign-in:\n{where}\n\nFor your security it only takes effect on {when}.\n\nIf this wasn't you, cancel it now — that device will also be signed out:",
                (n, app) => $"مرحباً {n}،\n\nطُلب تغيير كلمة مرور حسابك على {app} من تسجيل دخول جديد:\n{where}\n\nلحماية حسابك لن يتم التغيير قبل {when}.\n\nإذا لم تكن أنت، ألغِ الطلب الآن — وسيتم تسجيل خروج ذلك الجهاز أيضاً:",
                "password-cancel?token=" + token, "Not me — cancel the change", "ليس أنا — ألغِ التغيير");
            return new Created { Request = r, CancelToken = token };
        }

        public static Task<PasswordChangeRequest> PendingAsync(AppDbContext db, Guid userId) =>
            db.PasswordChangeRequests.AsNoTracking().Where(x => x.UserId == userId && x.Status == "Pending").OrderByDescending(x => x.CreatedUtc).FirstOrDefaultAsync();

        /// <summary>Cancels the user's pending change. signOutRequester: also end the session that asked for it ("not me").</summary>
        public static async Task<PasswordChangeRequest> CancelForUserAsync(AppDbContext db, Guid userId, bool? signOutRequester)
        {
            var list = await db.PasswordChangeRequests.Where(x => x.UserId == userId && x.Status == "Pending").ToListAsync();
            foreach (var r in list) { r.Status = "Cancelled"; r.ResolvedUtc = DateTime.UtcNow; }
            if (list.Count > 0) await db.SaveChangesAsync();
            if (signOutRequester == true)
                foreach (var r in list) if (r.SessionId is Guid sid) await Sessions.RevokeAsync(db, sid, SessionRules.ReasonPasswordCancelled);
            return list.FirstOrDefault();
        }

        /// <summary>The "Not me — cancel" link: cancels it and signs the requesting device out.</summary>
        public static async Task<PasswordChangeRequest> CancelByTokenAsync(AppDbContext db, string token)
        {
            if (string.IsNullOrWhiteSpace(token)) return null;
            var hash = SessionRules.Hash(token);
            var r = await db.PasswordChangeRequests.FirstOrDefaultAsync(x => x.CancelTokenHash == hash);
            if (r == null || r.Status != "Pending") return r;
            r.Status = "Cancelled";
            r.ResolvedUtc = DateTime.UtcNow;
            await db.SaveChangesAsync();
            if (r.SessionId is Guid sid) await Sessions.RevokeAsync(db, sid, SessionRules.ReasonPasswordCancelled);
            return r;
        }

        /// <summary>Holds whose time has come → the new password applies; other devices are signed out.</summary>
        public static async Task ApplyDueAsync(IServiceProvider sp)
        {
            var db = sp.GetRequiredService<AppDbContext>();
            var now = DateTime.UtcNow;
            var due = await db.PasswordChangeRequests.Where(x => x.Status == "Pending" && x.AppliesAtUtc <= now).Take(20).ToListAsync();
            if (due.Count == 0) return;
            var users = sp.GetRequiredService<UserManager<ApplicationUser>>();
            var cfg = sp.GetRequiredService<IConfiguration>();
            foreach (var r in due)
            {
                var u = await users.FindByIdAsync(r.UserId.ToString());
                // the requesting sign-in must still be alive (signed out / disabled → nothing applies)
                var requesterAlive = r.SessionId is Guid sid && await db.UserSessions.AnyAsync(x => x.Id == sid && x.RevokedUtc == null);
                if (u == null || u.IsDeleted || u.IsDisabled || !requesterAlive)
                {
                    r.Status = "Cancelled"; r.ResolvedUtc = now;
                    await db.SaveChangesAsync();
                    continue;
                }
                u.PasswordHash = r.PasswordHash;
                // Not UpdateSecurityStampAsync: the sessions below already sign the others out at once,
                // and a new stamp would also throw out the device that asked (Identity re-checks it).
                await users.UpdateAsync(u);
                r.Status = "Applied"; r.ResolvedUtc = now;
                await db.SaveChangesAsync();
                await Sessions.RevokeUserAsync(db, u.Id, SessionRules.ReasonPasswordChanged, r.SessionId);
                await AlertChangedAsync(db, cfg, u, r.DeviceName, r.Ip);
            }
        }

        /// <summary>"Your password was changed" (with a way back: reset it).</summary>
        public static Task AlertChangedAsync(AppDbContext db, IConfiguration cfg, ApplicationUser u, string device, string ip)
        {
            var where = $"{device ?? "?"}{(string.IsNullOrWhiteSpace(ip) ? "" : " · IP " + ip)} · {DateTimeUtility.Local(DateTime.UtcNow)}";
            return Sessions.AlertAsync(db, cfg, u,
                (n, app) => $"Hello {n},\n\nThe password of your {app} account was changed:\n{where}\n\nYour other devices were signed out. If this wasn't you, reset your password now with a code sent to your e-mail or phone:",
                (n, app) => $"مرحباً {n}،\n\nتم تغيير كلمة مرور حسابك على {app}:\n{where}\n\nتم تسجيل خروج أجهزتك الأخرى. إذا لم تكن أنت، أعد تعيين كلمة المرور الآن برمز يُرسل إلى بريدك أو هاتفك:",
                "login?reset=1", "Reset my password", "إعادة تعيين كلمة المرور");
        }
    }
}
