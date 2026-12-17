using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace HyveReactApp.Helpers
{
    // Applies / reverts e-mail and phone changes (ContactChangeController) and runs the 48-hour
    // holds (AccountMaintenanceService loop). Kept in one place so every path does the same things:
    // update the user, mark the new contact verified, sign out other sessions, and alert the OLD
    // contacts with a "Not you? Undo" link.
    public static class ContactChanges
    {
        public const int CooldownHours = 24;       // one change per 24 h (e-mail OR phone)
        public const int UndoDays = 7;             // how long the Undo link works
        public const int HoldHours = 48;           // password-only path waits this long
        public const int RequestMinutes = 30;      // a started change must finish within this

        public static bool IsRealEmail(string e) =>
            !string.IsNullOrWhiteSpace(e) && e.Contains('@')
            && !e.EndsWith(".local", StringComparison.OrdinalIgnoreCase) && !e.EndsWith(".test", StringComparison.OrdinalIgnoreCase);

        public static string Phone(ApplicationUser u) => string.IsNullOrWhiteSpace(u.PhoneNumberWithCode) ? u.PhoneNumberE164 : u.PhoneNumberWithCode;

        public static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();

        // Snapshot of the current contact, stored on the request for Undo.
        public static void Snapshot(ContactChangeRequest r, ApplicationUser u)
        {
            r.OldEmail = u.Email; r.OldEmailConfirmed = u.EmailConfirmed;
            r.OldPhoneWithCode = u.PhoneNumberWithCode; r.OldPhoneE164 = u.PhoneNumberE164; r.OldPhoneNumber = u.PhoneNumber;
            r.OldPhoneCode = u.PhoneNumberCode; r.OldCountryCode = u.CountryCode; r.OldCountryId = u.CountryId; r.OldPhoneConfirmed = u.PhoneNumberConfirmed;
        }

        // Puts the new value on the user (does not save) and returns an error text or null.
        public static async Task<string> ApplyToUserAsync(AppDbContext db, UserManager<ApplicationUser> users, ApplicationUser u, ContactChangeRequest r)
        {
            if (r.Kind == "Email")
            {
                var other = await users.FindByEmailAsync(r.NewEmail);
                if (other != null && other.Id != u.Id && !other.IsDeleted) return "EMAIL_ALREADY_USED";
                // the e-mail is also the login name when the account was created with it
                var userNameWasEmail = string.Equals(u.UserName, u.Email, StringComparison.OrdinalIgnoreCase) || !IsRealEmail(u.Email);
                u.Email = r.NewEmail;
                u.NormalizedEmail = users.NormalizeEmail(r.NewEmail);
                u.EmailConfirmed = true;
                if (userNameWasEmail)
                {
                    var taken = await users.FindByNameAsync(r.NewEmail);
                    if (taken != null && taken.Id != u.Id) return "EMAIL_ALREADY_USED";
                    u.UserName = r.NewEmail;
                    u.NormalizedUserName = users.NormalizeName(r.NewEmail);
                }
            }
            else if (r.Kind == "Phone")
            {
                var e164 = r.NewPhoneE164;
                var digits = new string((e164 ?? "").Where(char.IsDigit).ToArray());
                var used = await db.Users.AnyAsync(x => x.Id != u.Id && !x.IsDeleted &&
                    (x.PhoneNumberE164 == e164 || (x.PhoneNumberWithCode != null && x.PhoneNumberWithCode.Replace("+", "").Replace(" ", "").Replace("-", "") == digits)));
                if (used) return "PHONE_ALREADY_USED_SHORT";
                u.PhoneNumberWithCode = r.NewPhoneWithCode;
                u.PhoneNumberE164 = e164;
                u.PhoneNumber = r.NewPhoneNumber;
                u.PhoneNumberCode = r.NewPhoneCode;
                if (!string.IsNullOrWhiteSpace(r.NewCountryCode))
                {
                    u.CountryCode = r.NewCountryCode;
                    var cid = await db.Countries.Where(c => !c.IsDeleted && c.Code.ToLower() == r.NewCountryCode.ToLower()).Select(c => c.Id).FirstOrDefaultAsync();
                    if (cid != Guid.Empty) u.CountryId = cid;
                }
                u.PhoneNumberConfirmed = true;
            }
            u.DateUpdated = DateTime.UtcNow;
            return null;
        }

        // Final step: save, sign out other sessions (new security stamp), alert the old contacts.
        public static async Task<string> CompleteAsync(AppDbContext db, UserManager<ApplicationUser> users, ApplicationUser u, ContactChangeRequest r, string appName, Guid? keepSessionId = null)
        {
            var err = await ApplyToUserAsync(db, users, u, r);
            if (err != null) return err;
            var res = await users.UpdateAsync(u);
            if (!res.Succeeded) return "SOMETHING_WENT_WRONG";
            await users.UpdateSecurityStampAsync(u);
            await Sessions.RevokeUserAsync(db, u.Id, SessionRules.ReasonContactChanged, keepSessionId); // other devices: signed out now
            r.Status = "Applied";
            r.AppliedUtc = DateTime.UtcNow;
            r.UndoToken ??= NewToken();
            r.UndoExpiresUtc = DateTime.UtcNow.AddDays(UndoDays);
            await QueueAlertAsync(db, u, r, appName, scheduled: false);
            await db.SaveChangesAsync();
            return null;
        }

        // Puts the old contact back (Undo). The password is removed so the owner sets a new one
        // with a reset code sent to the restored contact; every session is signed out.
        public static async Task<string> RevertAsync(AppDbContext db, UserManager<ApplicationUser> users, ApplicationUser u, ContactChangeRequest r)
        {
            if (r.Kind == "Email")
            {
                var other = string.IsNullOrWhiteSpace(r.OldEmail) ? null : await users.FindByEmailAsync(r.OldEmail);
                if (other != null && other.Id != u.Id && !other.IsDeleted) return "UNDO_CONFLICT";
                var userNameWasEmail = string.Equals(u.UserName, u.Email, StringComparison.OrdinalIgnoreCase);
                u.Email = r.OldEmail; u.NormalizedEmail = users.NormalizeEmail(r.OldEmail); u.EmailConfirmed = r.OldEmailConfirmed;
                if (userNameWasEmail && !string.IsNullOrWhiteSpace(r.OldEmail)) { u.UserName = r.OldEmail; u.NormalizedUserName = users.NormalizeName(r.OldEmail); }
            }
            else if (r.Kind == "Phone")
            {
                u.PhoneNumberWithCode = r.OldPhoneWithCode; u.PhoneNumberE164 = r.OldPhoneE164; u.PhoneNumber = r.OldPhoneNumber;
                u.PhoneNumberCode = r.OldPhoneCode; u.CountryCode = r.OldCountryCode; u.PhoneNumberConfirmed = r.OldPhoneConfirmed;
                if (r.OldCountryId is Guid cid && cid != Guid.Empty) u.CountryId = cid;
            }
            u.DateUpdated = DateTime.UtcNow;
            var res = await users.UpdateAsync(u);
            if (!res.Succeeded) return "SOMETHING_WENT_WRONG";
            if (await users.HasPasswordAsync(u)) await users.RemovePasswordAsync(u);
            await users.UpdateSecurityStampAsync(u);
            await Sessions.RevokeUserAsync(db, u.Id, SessionRules.ReasonContactUndo); // every device, incl. the intruder's
            r.Status = "Undone";
            r.UndoExpiresUtc = DateTime.UtcNow; // single use
            await db.SaveChangesAsync();
            return null;
        }

        // Security alert to the OLD contacts (e-mail and phone) with the Undo link.
        public static async Task QueueAlertAsync(AppDbContext db, ApplicationUser u, ContactChangeRequest r, string app, bool scheduled)
        {
            var lang = SecurityAlerts.Lang();
            var ar = lang == "ar";
            var name = string.IsNullOrWhiteSpace(u.FirstName) ? (u.FullName ?? "").Split(' ')[0] : u.FirstName;
            var what = r.Kind == "Email"
                ? (ar ? "البريد الإلكتروني" : "e-mail address")
                : (ar ? "رقم الهاتف" : "phone number");
            var newValue = r.Kind == "Email" ? Mask(r.NewEmail) : MaskPhone(r.NewPhoneWithCode);
            var undo = AppLinks.Link("contact-undo?token=" + r.UndoToken);
            var support = SupportLine(ar);

            var body = ar
                ? (scheduled
                    ? $"مرحباً {name}،\n\nطُلب تغيير {what} في حسابك على {app} إلى {newValue}. سيتم التغيير بعد {HoldHours} ساعة."
                    : $"مرحباً {name}،\n\nتم تغيير {what} في حسابك على {app} إلى {newValue}.")
                : (scheduled
                    ? $"Hello {name},\n\nA change of the {what} on your {app} account to {newValue} was requested. It takes effect in {HoldHours} hours."
                    : $"Hello {name},\n\nThe {what} on your {app} account was changed to {newValue}.");
            body += ar
                ? $"\n\nإذا لم تكن أنت، {(undo != null ? $"اضغط هنا خلال {UndoDays} أيام لإلغاء التغيير وتأمين حسابك:\n{undo}" : "تواصل معنا فوراً.")}"
                : $"\n\nIf this wasn't you, {(undo != null ? $"tap here within {UndoDays} days to undo it and secure your account:\n{undo}" : "contact us right away.")}";
            if (support != null) body += "\n\n" + support;
            body += "\n\n" + app;

            var toEmail = IsRealEmail(r.OldEmail) ? r.OldEmail : null;
            var toPhone = string.IsNullOrWhiteSpace(r.OldPhoneWithCode) ? r.OldPhoneE164 : r.OldPhoneWithCode;
            // e-mail change → alert the old e-mail (and phone); phone change → the old phone (and e-mail)
            if (string.IsNullOrWhiteSpace(toPhone) && toEmail == null) return;
            SecurityAlerts.Enqueue(new SecurityAlert
            {
                ToPhone = toPhone, ToEmail = toEmail, Language = lang,
                Subject = ar ? $"تنبيه أمني · {app}" : $"Security alert · {app}",
                Body = body,
                LinkUrl = undo, LinkLabel = undo == null ? null : (ar ? "ليس أنا — ألغِ التغيير" : "Not me — undo this change"),
            });
        }

        public static string SupportLine(bool ar)
        {
            var s = SiteSettingCache.GetSetting();
            var parts = new List<string>();
            if (!string.IsNullOrWhiteSpace(s?.PhoneNumberWithCode)) parts.Add(s.PhoneNumberWithCode);
            if (!string.IsNullOrWhiteSpace(s?.Email)) parts.Add(s.Email);
            if (parts.Count == 0) return null;
            return (ar ? "الدعم: " : "Support: ") + string.Join(" · ", parts);
        }

        public static string Mask(string email)
        {
            if (string.IsNullOrWhiteSpace(email) || !email.Contains('@')) return email;
            var i = email.IndexOf('@');
            var name = email[..i];
            return name[..Math.Min(2, name.Length)] + new string('•', Math.Max(3, name.Length - 2)) + email[i..];
        }

        public static string MaskPhone(string phone)
        {
            var d = new string((phone ?? "").Where(c => char.IsDigit(c) || c == '+').ToArray());
            return d.Length < 7 ? phone : $"{d[..4]} ••• {d[^3..]}";
        }

        // 48-hour holds whose time has come (called from the CustomerMessageService loop).
        public static async Task ApplyDueAsync(IServiceProvider sp)
        {
            var db = sp.GetRequiredService<AppDbContext>();
            var now = DateTime.UtcNow;
            var due = await db.ContactChangeRequests.Where(x => !x.IsDeleted && x.Status == "Scheduled" && x.AppliesAtUtc <= now).Take(20).ToListAsync();
            if (due.Count == 0) return;
            var users = sp.GetRequiredService<UserManager<ApplicationUser>>();
            var app = sp.GetRequiredService<IConfiguration>()["SettingName"] ?? "Hyve App";
            foreach (var r in due)
            {
                var u = await users.FindByIdAsync(r.UserId.ToString());
                if (u == null || u.IsDeleted) { r.Status = "Cancelled"; continue; }
                var err = await CompleteAsync(db, users, u, r, app);
                if (err != null) r.Status = "Cancelled";
            }
            await db.SaveChangesAsync();
        }
    }
}
