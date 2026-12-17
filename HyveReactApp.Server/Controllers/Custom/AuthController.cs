using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers.Custom
{
    // Sessions for the website (cookie) and the mobile app (access JWT + refresh token):
    //   POST Refresh          — mobile: { refreshToken } → new access token + new refresh token (rotation)
    //   POST Logout           — ends THIS device's session (cookie, bearer or { refreshToken })
    //   GET  Session          — this session's remaining time (website idle warning); not counted as activity
    //   POST Session/Ping     — "Stay signed in": counts as activity
    //   GET  Sessions         — my devices;  POST Sessions/Revoke { id };  POST Sessions/RevokeOthers
    //   POST Users/RevokeAll  — staff: sign a user out everywhere
    //   GET  StepUp, POST StepUp/Send { via }, POST StepUp/Verify { code | password } — "confirm it's you"
    //   GET  PasswordChange, POST PasswordChange/CancelMine, POST PasswordChange/Cancel { token } (link)
    //
    // Someone else on the account (a friend, a stolen password) — the rules:
    //   • a sign-in younger than Auth:NewSessionHours can't end OLDER sessions (only newer ones / itself);
    //   • signing out other devices and changing the password need a fresh code (Auth:StepUpMinutes);
    //   • a password change from a new sign-in waits Auth:PasswordHoldHours and can be cancelled;
    //   • the owner gets a security alert for each of these.
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private const string BothSchemes = "Identity.Application," + JwtBearerDefaults.AuthenticationScheme;

        private readonly AppDbContext _db;
        private readonly IConfiguration _cfg;
        private readonly UserManager<ApplicationUser> _users;
        private readonly IVerificationUtility _codes;
        private readonly ILoginProtection _protection;
        private readonly IEmailUtility _email;

        public AuthController(AppDbContext db, IConfiguration cfg, UserManager<ApplicationUser> users, IVerificationUtility codes, ILoginProtection protection, IEmailUtility email)
        {
            _db = db;
            _cfg = cfg;
            _users = users;
            _codes = codes;
            _protection = protection;
            _email = email;
        }

        private string App => _cfg["SettingName"] ?? "Hyve App";
        private IActionResult Fail(string key) => BadRequest(new { code = key, message = LocalizationUtility.T(Lang, key) });
        private IActionResult StepUpRequired() => StatusCode(403, new { code = "STEP_UP_REQUIRED", message = LocalizationUtility.T(Lang, "STEP_UP_REQUIRED") });
        private IActionResult NewSessionBlocked(int hours) => StatusCode(403, new
        {
            code = "NEW_SESSION_BLOCKED",
            hoursLeft = hours,
            message = LocalizationUtility.T(Lang, "NEW_SESSION_BLOCKED", new() { { "hours", hours.ToString() } }),
        });

        private async Task<ApplicationUser> MeAsync()
        {
            var id = CurrentUserId;
            if (id == null) return null;
            var u = await _users.FindByIdAsync(id.Value.ToString());
            return u == null || u.IsDeleted || u.IsDisabled ? null : u;
        }

        private string Lang => HttpContext.Request.Headers.AcceptLanguage.ToString().ToLowerInvariant();
        private Guid? CurrentSid => Sessions.SidOf(User);
        private Guid? CurrentUserId => Sessions.UserIdOf(User);

        public class RefreshModel
        {
            public string RefreshToken { get; set; }
        }

        public class SessionIdModel
        {
            public Guid Id { get; set; }
        }

        // ------------------------------------------------------------------ mobile refresh
        [AllowAnonymous]
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        [HttpPost("Refresh")]
        public async Task<IActionResult> Refresh([FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] RefreshModel m)
        {
            var r = await Sessions.RefreshAsync(_db, _cfg, HttpContext, _users, m?.RefreshToken);
            if (r.Error != null)
                return Unauthorized(new { error = r.Error, code = r.Code, message = LocalizationUtility.T(Lang, "AUTH_" + r.Code) });
            return Ok(new
            {
                token = r.AccessToken,
                expiresIn = r.AccessSeconds / 60,           // minutes (same as at sign-in)
                expiresInSeconds = r.AccessSeconds,
                // null = this was a duplicate request: keep the refresh token you already have
                refreshToken = r.RefreshToken,
                refreshExpiresInSeconds = r.RefreshToken == null ? (int?)null : r.RefreshSeconds,
                sessionId = r.SessionId,
            });
        }

        // ------------------------------------------------------------------ logout (this device)
        [AllowAnonymous]
        [HttpPost("Logout")]
        public async Task<IActionResult> Logout([FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] RefreshModel m)
        {
            var sid = await AnySidAsync(HttpContext, _db, m?.RefreshToken);
            if (sid is Guid g) await Sessions.RevokeAsync(_db, g, SessionRules.ReasonSignedOut);
            await HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
            return Ok(new { signedOut = true });
        }

        /// <summary>This device's session id: from the cookie, else the bearer token, else a refresh token.</summary>
        public static async Task<Guid?> AnySidAsync(HttpContext http, AppDbContext db, string refreshToken)
        {
            var cookie = await http.AuthenticateAsync(IdentityConstants.ApplicationScheme);
            if (Sessions.SidOf(cookie?.Principal) is Guid c) return c;
            var bearer = await http.AuthenticateAsync(JwtBearerDefaults.AuthenticationScheme);
            if (Sessions.SidOf(bearer?.Principal) is Guid b) return b;
            if (!string.IsNullOrWhiteSpace(refreshToken))
            {
                var hash = SessionRules.Hash(refreshToken);
                var row = await db.UserSessionTokens.AsNoTracking().FirstOrDefaultAsync(t => t.TokenHash == hash);
                if (row != null) return row.SessionId;
            }
            return null;
        }

        // ------------------------------------------------------------------ current session
        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpGet("Session")]
        public Task<IActionResult> Session() => CurrentAsync();

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpPost("Session/Ping")]
        public Task<IActionResult> Ping() => CurrentAsync();   // the request itself counted as activity

        private async Task<IActionResult> CurrentAsync()
        {
            if (CurrentSid is not Guid sid) return Unauthorized(new { code = "SESSION_ENDED" });
            var s = await _db.UserSessions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == sid);
            if (s == null || s.RevokedUtc != null) return Unauthorized(new { code = "SESSION_ENDED" });
            var now = DateTime.UtcNow;
            var web = s.Kind == SessionRules.KindWeb;
            return Ok(new
            {
                id = s.Id,
                kind = s.Kind,
                idleExpiresInSeconds = (int)Math.Max(0, (s.IdleExpiresUtc - now).TotalSeconds),
                absoluteExpiresInSeconds = (int)Math.Max(0, (s.AbsoluteExpiresUtc - now).TotalSeconds),
                idleMinutes = web ? AuthSettings.WebIdleMinutes(_cfg) : AuthSettings.MobileRefreshIdleMinutes(_cfg),
                warningSeconds = AuthSettings.WebIdleWarningSeconds(_cfg),
                rememberMe = s.RememberMe,
            });
        }

        // ------------------------------------------------------------------ my devices
        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpGet("Sessions")]
        public async Task<IActionResult> MySessions()
        {
            if (CurrentUserId is not Guid uid) return Unauthorized();
            var current = CurrentSid;
            var list = await Sessions.ActiveAsync(_db, uid);
            var now = DateTime.UtcNow;
            var age = AuthSettings.NewSessionAge(_cfg);
            var me = list.FirstOrDefault(x => x.Id == current);
            var meCreated = me?.CreatedUtc ?? now;
            return Ok(new
            {
                currentIsNew = SessionRules.IsNew(meCreated, now, age),
                hoursUntilTrusted = SessionRules.HoursUntilTrusted(meCreated, now, age),
                stepUp = me != null && SessionRules.StepUpValid(me.StepUpUntilUtc, now),
                items = list
                .OrderByDescending(x => x.Id == current)
                .ThenByDescending(x => x.LastSeenUtc)
                .Select(x => new
                {
                    x.Id,
                    // may THIS sign-in end that one? (itself always; older ones only once it is not new)
                    CanEnd = x.Id == current || SessionRules.CanEnd(meCreated, x.CreatedUtc, now, age),
                    x.Kind,
                    x.DeviceName,
                    x.Browser,
                    x.OS,
                    Ip = x.LastIp,
                    x.Method,
                    Current = x.Id == current,
                    Created = DateTimeUtility.Local(x.CreatedUtc),
                    LastSeen = DateTimeUtility.Local(x.LastSeenUtc),
                    Expires = DateTimeUtility.Local(x.IdleExpiresUtc < x.AbsoluteExpiresUtc ? x.IdleExpiresUtc : x.AbsoluteExpiresUtc),
                }),
            });
        }

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpPost("Sessions/Revoke")]
        public async Task<IActionResult> RevokeOne([FromBody] SessionIdModel m)
        {
            if (CurrentUserId is not Guid uid) return Unauthorized();
            var s = await _db.UserSessions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == m.Id && x.UserId == uid);
            if (s == null) return NotFound(new { message = LocalizationUtility.T(Lang, "SESSION_NOT_FOUND") });
            var isCurrent = s.Id == CurrentSid;
            if (isCurrent)
            {
                // signing THIS device out is always allowed, no code needed
                await Sessions.RevokeAsync(_db, s.Id, SessionRules.ReasonSignedOut);
                await HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
                return Ok(new { revoked = 1, current = true });
            }
            var cur = await Sessions.CurrentAsync(_db, User);
            if (cur == null) return Unauthorized(new { code = "SESSION_ENDED" });
            var now = DateTime.UtcNow;
            var age = AuthSettings.NewSessionAge(_cfg);
            if (!SessionRules.CanEnd(cur.CreatedUtc, s.CreatedUtc, now, age))
            {
                await AlertBlockedAsync(uid, cur);
                return NewSessionBlocked(SessionRules.HoursUntilTrusted(cur.CreatedUtc, now, age));
            }
            if (!SessionRules.StepUpValid(cur.StepUpUntilUtc, now)) return StepUpRequired();
            await Sessions.RevokeAsync(_db, s.Id, SessionRules.ReasonSignedOutElsewhere);
            await AlertSignedOutAsync(uid, cur, 1, s.DeviceName);
            return Ok(new { revoked = 1, current = false });
        }

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpPost("Sessions/RevokeOthers")]
        public async Task<IActionResult> RevokeOthers()
        {
            if (CurrentUserId is not Guid uid || CurrentSid is not Guid sid) return Unauthorized();
            var cur = await Sessions.CurrentAsync(_db, User);
            if (cur == null) return Unauthorized(new { code = "SESSION_ENDED" });
            var now = DateTime.UtcNow;
            var age = AuthSettings.NewSessionAge(_cfg);
            var others = (await Sessions.ActiveAsync(_db, uid)).Where(x => x.Id != sid).ToList();
            var allowed = others.Where(x => SessionRules.CanEnd(cur.CreatedUtc, x.CreatedUtc, now, age)).ToList();
            var blocked = others.Count - allowed.Count;
            if (allowed.Count == 0 && blocked > 0)
            {
                await AlertBlockedAsync(uid, cur);
                return NewSessionBlocked(SessionRules.HoursUntilTrusted(cur.CreatedUtc, now, age));
            }
            if (!SessionRules.StepUpValid(cur.StepUpUntilUtc, now)) return StepUpRequired();
            foreach (var x in allowed) await Sessions.RevokeAsync(_db, x.Id, SessionRules.ReasonSignedOutElsewhere);
            if (allowed.Count > 0) await AlertSignedOutAsync(uid, cur, allowed.Count, null);
            if (blocked > 0) await AlertBlockedAsync(uid, cur);
            return Ok(new { revoked = allowed.Count, blocked, hoursLeft = blocked > 0 ? SessionRules.HoursUntilTrusted(cur.CreatedUtc, now, age) : 0 });
        }

        // ------------------------------------------------------------------ alerts for the owner
        private async Task AlertSignedOutAsync(Guid uid, UserSession by, int count, string device)
        {
            var u = await _users.FindByIdAsync(uid.ToString());
            if (u == null) return;
            var what = device ?? (count == 1 ? "1 device" : $"{count} devices");
            var whatAr = device ?? (count == 1 ? "جهاز واحد" : $"{count} أجهزة");
            var where = $"{by.DeviceName}{(string.IsNullOrWhiteSpace(by.LastIp) ? "" : " · IP " + by.LastIp)} · {DateTimeUtility.Local(DateTime.UtcNow)}";
            await Sessions.AlertAsync(_db, _cfg, u,
                (n, app) => $"Hello {n},\n\n{what} signed out of your {app} account from:\n{where}\n\nIf this wasn't you, reset your password now:",
                (n, app) => $"مرحباً {n}،\n\nتم تسجيل خروج {whatAr} من حسابك على {app} من:\n{where}\n\nإذا لم تكن أنت، أعد تعيين كلمة المرور الآن:",
                "login?reset=1", "Reset my password", "إعادة تعيين كلمة المرور");
        }

        private async Task AlertBlockedAsync(Guid uid, UserSession by)
        {
            var u = await _users.FindByIdAsync(uid.ToString());
            if (u == null) return;
            var where = $"{by.DeviceName}{(string.IsNullOrWhiteSpace(by.LastIp) ? "" : " · IP " + by.LastIp)} · {DateTimeUtility.Local(DateTime.UtcNow)}";
            await Sessions.AlertAsync(_db, _cfg, u,
                (n, app) => $"Hello {n},\n\nA new sign-in to your {app} account tried to sign out your other devices. We blocked it because that sign-in is new:\n{where}\n\nIf this wasn't you, sign that device out from your profile and change your password:",
                (n, app) => $"مرحباً {n}،\n\nحاول تسجيل دخول جديد إلى حسابك على {app} تسجيل خروج أجهزتك الأخرى. منعنا ذلك لأن تسجيل الدخول جديد:\n{where}\n\nإذا لم تكن أنت، سجّل خروج ذلك الجهاز من ملفك الشخصي وغيّر كلمة المرور:",
                "profile#sessions", "Review your devices", "مراجعة الأجهزة", throttleKey: "blocked");
        }

        // ------------------------------------------------------------------ "confirm it's you"
        public class StepUpSendModel { public string Via { get; set; } }
        public class StepUpVerifyModel { public string Code { get; set; } public string Password { get; set; } }

        // Which ways this user can confirm: a code to a VERIFIED e-mail / phone; if none is verified, an
        // unverified one; if there is no contact at all, the password.
        private static (bool email, bool phone) Channels(ApplicationUser u)
        {
            var realEmail = ContactChanges.IsRealEmail(u.Email);
            var hasPhone = !string.IsNullOrWhiteSpace(ContactChanges.Phone(u));
            var vEmail = realEmail && u.EmailConfirmed;
            var vPhone = hasPhone && u.PhoneNumberConfirmed;
            return vEmail || vPhone ? (vEmail, vPhone) : (realEmail, hasPhone);
        }

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpGet("StepUp")]
        public async Task<IActionResult> StepUp()
        {
            var u = await MeAsync();
            var s = await Sessions.CurrentAsync(_db, User);
            if (u == null || s == null) return Unauthorized(new { code = "SESSION_ENDED" });
            var (email, phone) = Channels(u);
            var now = DateTime.UtcNow;
            return Ok(new
            {
                verified = SessionRules.StepUpValid(s.StepUpUntilUtc, now),
                expiresInSeconds = s.StepUpUntilUtc is DateTime t && t > now ? (int)(t - now).TotalSeconds : 0,
                minutes = (int)Math.Round(AuthSettings.StepUpDuration(_cfg).TotalMinutes),
                email = email ? ContactChanges.Mask(u.Email) : null,
                phone = phone ? ContactChanges.MaskPhone(ContactChanges.Phone(u)) : null,
                password = !email && !phone,
            });
        }

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        [HttpPost("StepUp/Send")]
        public async Task<IActionResult> StepUpSend([FromBody] StepUpSendModel m)
        {
            var u = await MeAsync();
            if (u == null) return Unauthorized(new { code = "SESSION_ENDED" });
            var (email, phone) = Channels(u);
            var via = m?.Via == "Phone" ? "Phone" : "Email";
            if ((via == "Email" && !email) || (via == "Phone" && !phone)) return Fail("SOMETHING_WENT_WRONG");

            var limit = await _codes.CheckRateLimitAsync(u.Id, VerificationType.StepUp);
            if (limit.IsBlocked)
                return StatusCode(429, new { code = "RATE_LIMITED", message = LocalizationUtility.T(Lang, limit.ErrorMessageKey), retryAfterSeconds = (int)Math.Ceiling((limit.RetryAfter ?? TimeSpan.FromMinutes(1)).TotalSeconds) });
            var old = await _db.VerificationCodes.Where(x => x.UserId == u.Id && x.Type == VerificationType.StepUp && !x.IsUsed).ToListAsync();
            foreach (var c in old) c.IsUsed = true;
            await _db.SaveChangesAsync();
            var code = await _codes.CreateVerificationCodeAsync(u.Id, VerificationType.StepUp);
            bool sent;
            if (via == "Email")
            {
                try
                {
                    var html = EmailTemplateHelper.BuildVerificationEmail(Lang, u.FullName, code, App);
                    await _email.SendAsync(u.Email, LocalizationUtility.T(Lang, "EMAIL_VERIFY_SUBJECT", new() { { "app", App } }), html);
                    sent = true;
                }
                catch { sent = false; }
            }
            else sent = await PhoneMessageUtility.SendVerificationCodeAsync(_cfg, Lang, ContactChanges.Phone(u), code);
            if (!sent) return Fail(via == "Email" ? "CONTACT_EMAIL_SEND_FAILED" : "CONTACT_WHATSAPP_SEND_FAILED");
            return Ok(new
            {
                sentTo = via == "Email" ? ContactChanges.Mask(u.Email) : ContactChanges.MaskPhone(ContactChanges.Phone(u)),
                resendAfterSeconds = await _codes.ResendAfterSecondsAsync(u.Id, VerificationType.StepUp),
            });
        }

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        [HttpPost("StepUp/Verify")]
        public async Task<IActionResult> StepUpVerify([FromBody] StepUpVerifyModel m)
        {
            var u = await MeAsync();
            if (u == null || CurrentSid is not Guid sid) return Unauthorized(new { code = "SESSION_ENDED" });
            var (email, phone) = Channels(u);
            if (!email && !phone)
            {
                // no contact at all → the password
                if (string.IsNullOrEmpty(m?.Password) || !await _users.CheckPasswordAsync(u, m.Password))
                {
                    if (await _protection.RegisterFailureAsync(u, "Confirm it's you — wrong password", null) is int mins)
                        return Unauthorized(new { code = "ACCOUNT_LOCKED", message = LocalizationUtility.T(Lang, "ACCOUNT_LOCKED", new() { { "minutes", mins.ToString() } }) });
                    return Fail("CURRENT_PASSWORD_INCORRECT");
                }
            }
            else
            {
                var c = (m?.Code ?? "").Trim();
                var row = c.Length == 0 ? null : await _db.VerificationCodes
                    .Where(x => x.UserId == u.Id && x.Type == VerificationType.StepUp && x.Code == c && !x.IsUsed && x.ExpireAt > DateTime.UtcNow)
                    .OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
                if (row == null)
                {
                    var cancelled = await _protection.RegisterWrongCodeAsync(u.Id, VerificationType.StepUp);
                    return Fail(cancelled ? "CODE_TOO_MANY_ATTEMPTS" : "INVALID_OR_EXPIRED_VERIFICATION_CODE");
                }
                row.IsUsed = true;
                await _db.SaveChangesAsync();
            }
            var until = await Sessions.GrantStepUpAsync(_db, _cfg, sid);
            if (until == null) return Unauthorized(new { code = "SESSION_ENDED" });
            return Ok(new { verified = true, expiresInSeconds = (int)(until.Value - DateTime.UtcNow).TotalSeconds });
        }

        // ------------------------------------------------------------------ password change waiting
        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpGet("PasswordChange")]
        public async Task<IActionResult> PendingPasswordChange()
        {
            if (CurrentUserId is not Guid uid) return Unauthorized();
            var p = await PasswordChanges.PendingAsync(_db, uid);
            if (p == null) return Ok(new { pending = false });
            return Ok(new { pending = true, appliesAt = DateTimeUtility.Local(p.AppliesAtUtc), deviceName = p.DeviceName, requestedHere = p.SessionId == CurrentSid });
        }

        [Authorize(AuthenticationSchemes = BothSchemes)]
        [HttpPost("PasswordChange/CancelMine")]
        public async Task<IActionResult> CancelMyPasswordChange()
        {
            if (CurrentUserId is not Guid uid) return Unauthorized();
            var p = await PasswordChanges.PendingAsync(_db, uid);
            if (p == null) return Ok(new { cancelled = false });
            // cancelled from ANOTHER device = "that wasn't me" → that device is signed out too
            var other = p.SessionId != CurrentSid;
            await PasswordChanges.CancelForUserAsync(_db, uid, other);
            return Ok(new { cancelled = true, signedOutDevice = other ? p.DeviceName : null });
        }

        // The "Not me — cancel" link in the alert (works signed out).
        [AllowAnonymous]
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        [HttpPost("PasswordChange/Cancel")]
        public async Task<IActionResult> CancelPasswordChangeByLink([FromBody] RefreshModel m)
        {
            var token = m?.RefreshToken; // (same one-field body: { refreshToken: "<token from the link>" })
            var r = await PasswordChanges.CancelByTokenAsync(_db, token);
            if (r == null) return NotFound(new { code = "LINK_INVALID", message = LocalizationUtility.T(Lang, "LINK_INVALID") });
            return Ok(new { status = r.Status, deviceName = r.DeviceName });
        }

        // ------------------------------------------------------------------ staff
        [Authorize(AuthenticationSchemes = BothSchemes, Roles = "SuperUser,Admin")]
        [HttpPost("Users/RevokeAll")]
        public async Task<IActionResult> RevokeUser([FromBody] SessionIdModel m)
        {
            var target = await _users.FindByIdAsync(m.Id.ToString());
            if (target == null) return NotFound(new { message = LocalizationUtility.T(Lang, "USER_NOT_FOUND") });
            // Only a SuperUser can sign out a SuperUser.
            // (GetRolesAsync, not IsInRoleAsync: this model's UserRole key order makes IsInRoleAsync always "no")
            if ((await _users.GetRolesAsync(target)).Contains("SuperUser") && !User.IsInRole("SuperUser")) return StatusCode(403);
            var count = await _db.UserSessions.CountAsync(x => x.UserId == target.Id && x.RevokedUtc == null);
            await Sessions.RevokeUserAsync(_db, target.Id, SessionRules.ReasonAdminSignOut);
            return Ok(new { revoked = count });
        }
    }
}
