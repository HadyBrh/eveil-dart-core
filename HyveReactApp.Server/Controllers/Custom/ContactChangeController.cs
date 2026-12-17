using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers.Custom
{
    // Profile → change / verify e-mail or phone.
    //   Start      → step 1: prove it's you (code to a CURRENT contact; password only when the
    //                account has no contact that can receive codes → change waits 48 h)
    //   Confirm    → step 1 code (also marks that current contact as verified)
    //   SendNew    → step 2: code to the NEW e-mail / phone number
    //   VerifyNew  → step 3: apply (or schedule), sign out other sessions, alert old contacts
    //   Undo       → "Not you?" link from the alert (anonymous, by secret token)
    // Every step is checked on the server; the old value stays until the last step succeeds.
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ContactChangeController : BaseController
    {
        private readonly UserManager<ApplicationUser> _users;
        private readonly SignInManager<ApplicationUser> _signIn;
        private readonly IVerificationUtility _codes;
        private readonly ILoginProtection _protection;
        private readonly IEmailUtility _email;
        private readonly IConfiguration _config;

        public ContactChangeController(IServiceProvider provider, UserManager<ApplicationUser> users, SignInManager<ApplicationUser> signIn,
            IVerificationUtility codes, ILoginProtection protection, IEmailUtility email, IConfiguration config) : base(provider)
        {
            _users = users; _signIn = signIn; _codes = codes; _protection = protection; _email = email; _config = config;
        }

        private string App => _config["SettingName"] ?? "Hyve App";
        private string Lang => HttpContext.Request.Headers["Accept-Language"].ToString()?.ToLower() ?? "en";
        private IActionResult Fail(string key, object extra = null) => BadRequest(new { message = LocalizationUtility.T(Lang, key), code = key, extra });

        private async Task<ApplicationUser> MeAsync()
        {
            var u = await _users.GetUserAsync(User);
            return u == null || u.IsDeleted || u.IsDisabled ? null : u;
        }

        private async Task<DateTime?> CooldownUntilAsync(Guid userId)
        {
            var since = DateTime.UtcNow.AddHours(-ContactChanges.CooldownHours);
            var last = await _appDbContext.ContactChangeRequests.AsNoTracking()
                .Where(r => r.UserId == userId && !r.IsDeleted && (r.Status == "Applied" || r.Status == "Scheduled") && (r.Kind == "Email" || r.Kind == "Phone")
                            && (r.AppliedUtc >= since || (r.Status == "Scheduled")))
                .OrderByDescending(r => r.DateCreated).FirstOrDefaultAsync();
            if (last == null) return null;
            if (last.Status == "Scheduled") return last.AppliesAtUtc;
            return last.AppliedUtc?.AddHours(ContactChanges.CooldownHours);
        }

        // ---------------------------------------------------------------- what the profile shows
        [HttpGet("Options")]
        public async Task<IActionResult> Options()
        {
            var u = await MeAsync();
            if (u == null) return Unauthorized();
            var realEmail = ContactChanges.IsRealEmail(u.Email);
            var phone = ContactChanges.Phone(u);
            var cooldown = await CooldownUntilAsync(u.Id);
            var pending = await _appDbContext.ContactChangeRequests.AsNoTracking()
                .Where(r => r.UserId == u.Id && !r.IsDeleted && r.Status == "Scheduled")
                .Select(r => new { r.Kind, r.NewEmail, r.NewPhoneWithCode, r.AppliesAtUtc }).FirstOrDefaultAsync();
            var s = SiteSettingCache.GetSetting();
            return Ok(new
            {
                Email = realEmail ? u.Email : null,
                EmailVerified = realEmail && u.EmailConfirmed,
                Phone = phone,
                PhoneVerified = !string.IsNullOrWhiteSpace(phone) && u.PhoneNumberConfirmed,
                // Step-1 channels that can receive a code right now
                CanCodeEmail = realEmail,
                CanCodePhone = !string.IsNullOrWhiteSpace(phone),
                HasPassword = await _users.HasPasswordAsync(u),
                CooldownUntil = cooldown is DateTime c && c > DateTime.UtcNow ? DateTimeUtility.Local(c) : null,
                Pending = pending == null ? null : new { pending.Kind, Value = pending.Kind == "Email" ? pending.NewEmail : pending.NewPhoneWithCode, AppliesAt = DateTimeUtility.Local(pending.AppliesAtUtc) },
                Support = new { Email = s?.Email, Phone = s?.PhoneNumberWithCode },
            });
        }

        // ---------------------------------------------------------------- step 1
        public class StartModel
        {
            public string Kind { get; set; }      // Email | Phone | Verify
            public string Via { get; set; }       // Email | Phone | Password
            public string Password { get; set; }
            // Verify only: which current contact to verify (Email | Phone) — same as Via
        }

        [HttpPost("Start")]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        public async Task<IActionResult> Start([FromBody] StartModel m)
        {
            var u = await MeAsync();
            if (u == null) return Unauthorized();
            var kind = m?.Kind is "Email" or "Phone" or "Verify" ? m.Kind : null;
            var via = m?.Via is "Email" or "Phone" or "Password" ? m.Via : null;
            if (kind == null || via == null) return Fail("SOMETHING_WENT_WRONG");

            var canEmail = ContactChanges.IsRealEmail(u.Email);
            var canPhone = !string.IsNullOrWhiteSpace(ContactChanges.Phone(u));
            if (kind != "Verify")
            {
                if (await CooldownUntilAsync(u.Id) is DateTime until && until > DateTime.UtcNow)
                    return BadRequest(new { message = LocalizationUtility.T(Lang, "CONTACT_COOLDOWN", new() { { "time", DateTimeUtility.Local(until) } }), code = "CONTACT_COOLDOWN" });
            }

            // Password is only allowed when no current contact can receive a code.
            if (via == "Password")
            {
                if (kind == "Verify" || canEmail || canPhone) return Fail("CONTACT_USE_CODE");
                if (string.IsNullOrEmpty(m.Password) || !await _users.CheckPasswordAsync(u, m.Password))
                {
                    if (await _protection.RegisterFailureAsync(u, "Contact change — wrong password", null) is int mins)
                        return Unauthorized(new { message = LocalizationUtility.T(Lang, "ACCOUNT_LOCKED", new() { { "minutes", mins.ToString() } }), code = "ACCOUNT_LOCKED" });
                    return Fail("CONTACT_WRONG_PASSWORD");
                }
            }
            if (via == "Email" && !canEmail) return Fail("SOMETHING_WENT_WRONG");
            if (via == "Phone" && !canPhone) return Fail("SOMETHING_WENT_WRONG");

            // one active request per user
            var open = await _appDbContext.ContactChangeRequests.Where(r => r.UserId == u.Id && !r.IsDeleted && (r.Status == "Confirming" || r.Status == "Confirmed" || r.Status == "NewSent")).ToListAsync();
            foreach (var o in open) o.Status = "Cancelled";

            var req = new ContactChangeRequest { UserId = u.Id, Kind = kind, ProofVia = via, Status = via == "Password" ? "Confirmed" : "Confirming", ExpiresUtc = DateTime.UtcNow.AddMinutes(ContactChanges.RequestMinutes) };
            req.Initialize();
            ContactChanges.Snapshot(req, u);
            _appDbContext.ContactChangeRequests.Add(req);

            int resendAfter = 0;
            if (via != "Password")
            {
                var limit = await _codes.CheckRateLimitAsync(u.Id, VerificationType.ContactConfirm);
                if (limit.IsBlocked) return StatusCode(429, new { message = LocalizationUtility.T(Lang, limit.ErrorMessageKey), code = "RATE_LIMITED", retryAfterSeconds = (int)Math.Ceiling((limit.RetryAfter ?? TimeSpan.FromMinutes(1)).TotalSeconds) });
                await InvalidateCodesAsync(u.Id, VerificationType.ContactConfirm);
                var code = await _codes.CreateVerificationCodeAsync(u.Id, VerificationType.ContactConfirm);
                var sent = via == "Email" ? await SendEmailCodeAsync(u.Email, u.FullName, code) : await PhoneMessageUtility.SendVerificationCodeAsync(_config, Lang, ContactChanges.Phone(u), code);
                if (!sent) return Fail(via == "Email" ? "CONTACT_EMAIL_SEND_FAILED" : "CONTACT_WHATSAPP_SEND_FAILED");
                resendAfter = await _codes.ResendAfterSecondsAsync(u.Id, VerificationType.ContactConfirm);
            }
            await _appDbContext.SaveChangesAsync();
            return Ok(new { Id = req.Id, Step = req.Status, ResendAfterSeconds = resendAfter, SentTo = via == "Email" ? ContactChanges.Mask(u.Email) : via == "Phone" ? ContactChanges.MaskPhone(ContactChanges.Phone(u)) : null });
        }

        public class CodeModel { public Guid Id { get; set; } public string Code { get; set; } }

        [HttpPost("Confirm")]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        public async Task<IActionResult> Confirm([FromBody] CodeModel m)
        {
            var (u, r, err) = await LoadAsync(m?.Id, "Confirming");
            if (err != null) return err;
            if (!await UseCodeAsync(u.Id, VerificationType.ContactConfirm, m.Code))
            {
                var cancelled = await _protection.RegisterWrongCodeAsync(u.Id, VerificationType.ContactConfirm);
                return Fail(cancelled ? "CODE_TOO_MANY_ATTEMPTS" : "INVALID_OR_EXPIRED_VERIFICATION_CODE");
            }
            // receiving the code proves this current contact → mark it verified
            if (r.ProofVia == "Email") u.EmailConfirmed = true; else if (r.ProofVia == "Phone") u.PhoneNumberConfirmed = true;
            await _users.UpdateAsync(u);
            r.Status = r.Kind == "Verify" ? "Applied" : "Confirmed";
            if (r.Kind == "Verify") r.AppliedUtc = DateTime.UtcNow;
            await _appDbContext.SaveChangesAsync();
            return Ok(new { Step = r.Status, Verified = r.Kind == "Verify" });
        }

        // ---------------------------------------------------------------- step 2
        public class NewModel
        {
            public Guid Id { get; set; }
            public string Email { get; set; }
            // phone parts, as produced by the phone field (same as sign-up)
            public string PhoneNumberWithCode { get; set; }
            public string PhoneNumber { get; set; }
            public string PhoneNumberCode { get; set; }
            public string CountryCode { get; set; }
        }

        [HttpPost("SendNew")]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        public async Task<IActionResult> SendNew([FromBody] NewModel m)
        {
            var (u, r, err) = await LoadAsync(m?.Id, "Confirmed", "NewSent");
            if (err != null) return err;

            if (r.Kind == "Email")
            {
                var email = (m.Email ?? "").Trim();
                if (!System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !ContactChanges.IsRealEmail(email)) return Fail("ERR_EMAIL_INVALID");
                if (string.Equals(email, u.Email, StringComparison.OrdinalIgnoreCase)) return Fail("CONTACT_SAME_VALUE");
                var other = await _users.FindByEmailAsync(email);
                if (other != null && other.Id != u.Id && !other.IsDeleted) return Fail("EMAIL_ALREADY_USED");
                r.NewEmail = email;
            }
            else
            {
                var digits = new string((m.PhoneNumberWithCode ?? "").Where(char.IsDigit).ToArray());
                if (digits.Length < 8 || digits.Length > 15) return Fail("ERR_PHONE_INVALID");
                if (!await PhonePolicy.IsAllowedAsync(_appDbContext, m.PhoneNumberWithCode)) return Fail("PHONE_COUNTRY_NOT_ALLOWED");
                var e164 = "+" + digits;
                if (e164 == u.PhoneNumberE164 || digits == new string((u.PhoneNumberWithCode ?? "").Where(char.IsDigit).ToArray())) return Fail("CONTACT_SAME_VALUE");
                var used = await _appDbContext.Users.AnyAsync(x => x.Id != u.Id && !x.IsDeleted &&
                    (x.PhoneNumberE164 == e164 || (x.PhoneNumberWithCode != null && x.PhoneNumberWithCode.Replace("+", "").Replace(" ", "").Replace("-", "") == digits)));
                if (used) return Fail("PHONE_ALREADY_USED_SHORT");
                r.NewPhoneWithCode = m.PhoneNumberWithCode.Trim(); r.NewPhoneE164 = e164;
                r.NewPhoneNumber = m.PhoneNumber?.Trim(); r.NewPhoneCode = m.PhoneNumberCode?.Trim(); r.NewCountryCode = m.CountryCode?.Trim();
            }

            var limit = await _codes.CheckRateLimitAsync(u.Id, VerificationType.ContactNew);
            if (limit.IsBlocked) return StatusCode(429, new { message = LocalizationUtility.T(Lang, limit.ErrorMessageKey), code = "RATE_LIMITED", retryAfterSeconds = (int)Math.Ceiling((limit.RetryAfter ?? TimeSpan.FromMinutes(1)).TotalSeconds) });
            await InvalidateCodesAsync(u.Id, VerificationType.ContactNew);
            var code = await _codes.CreateVerificationCodeAsync(u.Id, VerificationType.ContactNew);
            var sent = r.Kind == "Email" ? await SendEmailCodeAsync(r.NewEmail, u.FullName, code) : await PhoneMessageUtility.SendVerificationCodeAsync(_config, Lang, r.NewPhoneWithCode, code);
            if (!sent) return Fail(r.Kind == "Email" ? "CONTACT_EMAIL_SEND_FAILED" : "CONTACT_WHATSAPP_SEND_FAILED");
            r.Status = "NewSent";
            r.ExpiresUtc = DateTime.UtcNow.AddMinutes(ContactChanges.RequestMinutes);
            await _appDbContext.SaveChangesAsync();
            return Ok(new { Step = r.Status, ResendAfterSeconds = await _codes.ResendAfterSecondsAsync(u.Id, VerificationType.ContactNew), SentTo = r.Kind == "Email" ? r.NewEmail : r.NewPhoneWithCode });
        }

        // ---------------------------------------------------------------- step 3
        [HttpPost("VerifyNew")]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        public async Task<IActionResult> VerifyNew([FromBody] CodeModel m)
        {
            var (u, r, err) = await LoadAsync(m?.Id, "NewSent");
            if (err != null) return err;
            if (!await UseCodeAsync(u.Id, VerificationType.ContactNew, m.Code))
            {
                var cancelled = await _protection.RegisterWrongCodeAsync(u.Id, VerificationType.ContactNew);
                return Fail(cancelled ? "CODE_TOO_MANY_ATTEMPTS" : "INVALID_OR_EXPIRED_VERIFICATION_CODE");
            }

            // Password-only path: nothing could prove ownership of the old contact → wait 48 h.
            if (r.ProofVia == "Password")
            {
                r.Status = "Scheduled";
                r.AppliesAtUtc = DateTime.UtcNow.AddHours(ContactChanges.HoldHours);
                r.UndoToken = ContactChanges.NewToken();
                r.UndoExpiresUtc = r.AppliesAtUtc.Value.AddDays(ContactChanges.UndoDays);
                await ContactChanges.QueueAlertAsync(_appDbContext, u, r, App, scheduled: true);
                await _appDbContext.SaveChangesAsync();
                return Ok(new { Step = "Scheduled", AppliesAt = DateTimeUtility.Local(r.AppliesAtUtc) });
            }

            var fail = await ContactChanges.CompleteAsync(_appDbContext, _users, u, r, App, Sessions.SidOf(User));
            if (fail != null) return Fail(fail);
            await Sessions.RefreshCookieAsync(_signIn, HttpContext, u); // keep THIS device signed in; the others are signed out
            return Ok(new { Step = "Applied", Email = ContactChanges.IsRealEmail(u.Email) ? u.Email : null, Phone = ContactChanges.Phone(u) });
        }

        // ---------------------------------------------------------------- "Not you? Undo"
        public class UndoModel { public string Token { get; set; } }

        [HttpPost("Undo")]
        [AllowAnonymous]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        public async Task<IActionResult> Undo([FromBody] UndoModel m)
        {
            var token = (m?.Token ?? "").Trim();
            if (token.Length < 20) return Fail("UNDO_INVALID");
            var r = await _appDbContext.ContactChangeRequests.FirstOrDefaultAsync(x => x.UndoToken == token && !x.IsDeleted && (x.Status == "Applied" || x.Status == "Scheduled") && x.UndoExpiresUtc > DateTime.UtcNow);
            if (r == null) return Fail("UNDO_INVALID");
            var u = await _users.FindByIdAsync(r.UserId.ToString());
            if (u == null) return Fail("UNDO_INVALID");

            if (r.Status == "Scheduled")
            {
                r.Status = "Cancelled"; r.UndoExpiresUtc = DateTime.UtcNow;
                await _users.UpdateSecurityStampAsync(u);
                await _appDbContext.SaveChangesAsync();
                return Ok(new { Done = "Cancelled" });
            }
            var fail = await ContactChanges.RevertAsync(_appDbContext, _users, u, r);
            if (fail != null) return Fail(fail);
            return Ok(new { Done = "Reverted", NeedsPasswordReset = true });
        }

        // ---------------------------------------------------------------- helpers
        private async Task<(ApplicationUser, ContactChangeRequest, IActionResult)> LoadAsync(Guid? id, params string[] statuses)
        {
            var u = await MeAsync();
            if (u == null) return (null, null, Unauthorized());
            var r = id is Guid g ? await _appDbContext.ContactChangeRequests.FirstOrDefaultAsync(x => x.Id == g && x.UserId == u.Id && !x.IsDeleted) : null;
            if (r == null || !statuses.Contains(r.Status)) return (u, null, Fail("CONTACT_START_AGAIN"));
            if (r.ExpiresUtc < DateTime.UtcNow) { r.Status = "Expired"; await _appDbContext.SaveChangesAsync(); return (u, null, Fail("CONTACT_START_AGAIN")); }
            return (u, r, null);
        }

        private async Task InvalidateCodesAsync(Guid userId, VerificationType type)
        {
            var old = await _appDbContext.VerificationCodes.Where(x => x.UserId == userId && x.Type == type && !x.IsUsed).ToListAsync();
            foreach (var c in old) c.IsUsed = true;
        }

        private async Task<bool> UseCodeAsync(Guid userId, VerificationType type, string code)
        {
            if (string.IsNullOrWhiteSpace(code)) return false;
            var row = await _appDbContext.VerificationCodes.Where(x => x.UserId == userId && x.Type == type && x.Code == code.Trim() && !x.IsUsed && x.ExpireAt > DateTime.UtcNow)
                .OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
            if (row == null) return false;
            row.IsUsed = true;
            await _appDbContext.SaveChangesAsync();
            return true;
        }

        private async Task<bool> SendEmailCodeAsync(string to, string name, string code)
        {
            try
            {
                var html = EmailTemplateHelper.BuildVerificationEmail(Lang, name, code, App);
                var subject = LocalizationUtility.T(Lang, "EMAIL_VERIFY_SUBJECT", new() { { "app", App } });
                await _email.SendAsync(to, subject, html);
                return true;
            }
            catch { return false; }
        }
    }
}
