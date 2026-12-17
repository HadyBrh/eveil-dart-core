using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.Utilities;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace HyveReactApp.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AccountController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly RoleManager<Role> _roleManager;
        private readonly AppDbContext _appDbContext;
        private readonly IEmailUtility _emailUtility;
        private readonly IVerificationUtility _verificationUtility;
        private readonly ILoginAuditUtility _loginAuditUtility;
        private readonly IConfiguration _configuration;
        private readonly ILoginProtection _protection;

        public AccountController(UserManager<ApplicationUser> userManager, SignInManager<ApplicationUser> signInManager, RoleManager<Role> roleManager, AppDbContext appDbContext, IEmailUtility emailUtility, IVerificationUtility verificationUtility, ILoginAuditUtility loginAuditUtility, IConfiguration configuration, ILoginProtection protection)
        {
            _protection = protection;
            _userManager = userManager;
            _signInManager = signInManager;
            _roleManager = roleManager;
            _appDbContext = appDbContext;
            _emailUtility = emailUtility;
            _verificationUtility = verificationUtility;
            _loginAuditUtility = loginAuditUtility;
            _configuration = configuration;
        }

        static SemaphoreSlim AddLock = new SemaphoreSlim(1, 1);
        // ASP.NET Identity failures (duplicate e-mail, weak password…) → one translated message,
        // like every other error (instead of the raw [{ code, description }] list on screen).
        private IActionResult IdentityFailed(IdentityResult result)
        {
            var errors = new FieldErrors();
            foreach (var e in result.Errors)
            {
                if (e.Code is "DuplicateUserName" or "DuplicateEmail") errors.Add("email", LocalizationUtility.T(RequestLang, "EMAIL_ALREADY_USED"));
                else if (e.Code is "InvalidEmail" or "InvalidUserName") errors.Add("email", LocalizationUtility.T(RequestLang, "INVALID_EMAIL"));
                else if (e.Code.StartsWith("Password")) errors.Add("password", LocalizationUtility.T(RequestLang, "PASSWORD_POLICY_NOT_MET"));
            }
            if (errors.Any) return FieldsFailed(errors);
            return BadRequest(new { message = string.Join(" ", result.Errors.Select(e => e.Description)), code = result.Errors.FirstOrDefault()?.Code });
        }

        private IActionResult FieldsFailed(FieldErrors errors) =>
            BadRequest(errors.ToResponse(LocalizationUtility.T(RequestLang, "FIX_HIGHLIGHTED_FIELDS")));

        // Every check of a user's details at once (add / edit / sign-up): the person sees all problems
        // together, each under its field. password: null = not changed (edit). exceptId: the user being edited.
        private async Task<FieldErrors> CheckUserFieldsAsync(string firstName, string email, string phoneWithCode, string password,
            Guid? exceptId = null, string currentPhone = null, bool phoneRequired = true)
        {
            var errors = new FieldErrors();
            string required = LocalizationUtility.T(RequestLang, "FIELD_REQUIRED");

            if (string.IsNullOrWhiteSpace(firstName)) errors.Add("firstName", required);

            if (string.IsNullOrWhiteSpace(email)) errors.Add("email", required);
            else if (!new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email.Trim()))
                errors.Add("email", LocalizationUtility.T(RequestLang, "INVALID_EMAIL"));
            else
            {
                var normalized = _userManager.NormalizeEmail(email.Trim());
                if (await _userManager.Users.AnyAsync(u => (u.NormalizedEmail == normalized || u.NormalizedUserName == normalized) && !u.IsDeleted && (exceptId == null || u.Id != exceptId)))
                    errors.Add("email", LocalizationUtility.T(RequestLang, "EMAIL_ALREADY_USED"));
            }

            if (string.IsNullOrWhiteSpace(phoneWithCode)) { if (phoneRequired) errors.Add("phoneNumber", required); }
            else
            {
                var allowed = exceptId == null
                    ? await PhonePolicy.IsAllowedAsync(_appDbContext, phoneWithCode)
                    : await PhonePolicy.IsAllowedChangeAsync(_appDbContext, phoneWithCode, currentPhone);
                if (!allowed) errors.Add("phoneNumber", LocalizationUtility.T(RequestLang, "PHONE_COUNTRY_NOT_ALLOWED"));
                // same number in another spelling ("+961 70 999 999" / "+96170999999") counts as taken too
                else if (ToE164(phoneWithCode) is var e164 && await _userManager.Users.AnyAsync(u =>
                    (u.PhoneNumberWithCode == phoneWithCode || (e164 != null && u.PhoneNumberE164 == e164)) && !u.IsDeleted && (exceptId == null || u.Id != exceptId)))
                    errors.Add("phoneNumber", LocalizationUtility.T(RequestLang, "PHONE_ALREADY_USED").Replace("{phone}", phoneWithCode));
            }

            if (password != null)
            {
                if (string.IsNullOrEmpty(password)) errors.Add("password", required);
                else
                {
                    var probe = new ApplicationUser { UserName = email, Email = email };
                    foreach (var validator in _userManager.PasswordValidators)
                    {
                        var check = await validator.ValidateAsync(_userManager, probe, password);
                        if (!check.Succeeded) { errors.Add("password", LocalizationUtility.T(RequestLang, "PASSWORD_POLICY_NOT_MET")); break; }
                    }
                }
            }
            return errors;
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> Add([FromBody] Register model)
        {
            await AddLock.WaitAsync();
            try
            {
                if (!ModelState.IsValid) { return BadRequest(ModelState); }
                // all problems at once (each under its field), not one per submit
                var problems = await CheckUserFieldsAsync(model.FirstName, model.Email, model.PhoneNumberWithCode, model.Password ?? "", phoneRequired: false);
                if (problems.Any) return FieldsFailed(problems);

                var user = new ApplicationUser
                {
                    UserName = model.Email,
                    Email = model.Email,
                    FirstName = model.FirstName,
                    LastName = model.LastName,
                    FullName = $"{model.FirstName} {model.LastName}",
                    DateOfBirth = model.DateOfBirth,
                    CountryId = model.CountryId,
                    CountryCode = model.CountryCode,
                    PhoneNumberCode = model.PhoneNumberCode,
                    PhoneNumber = model.PhoneNumber,
                    PhoneNumberWithCode = model.PhoneNumberWithCode,
                    PhoneNumberE164 = ToE164(model.PhoneNumberWithCode),
                    PhoneNumberConfirmed = true,
                    EmailConfirmed = true,
                    DateCreated = DateTime.UtcNow,
                    DateUpdated = DateTime.UtcNow,
                };

                var result = await _userManager.CreateAsync(user, model.Password);
                if (!result.Succeeded) { return IdentityFailed(result); }

                if (model.Roles != null && model.Roles.Any())
                {
                    foreach (var role in model.Roles)
                    {
                        if (await _roleManager.RoleExistsAsync(role)) { await _userManager.AddToRoleAsync(user, role); }
                    }
                }
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                AddLock.Release();
            }
        }

        static SemaphoreSlim RegisterLock = new SemaphoreSlim(1, 1);
        // Public self-signup. Mirrors the Login response contract so the client can reuse the same
        // verification / direct-login handling. Gated by the ShowDashboardSignup setting.
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.SignupPolicy)]
        [HttpPost("Register")]
        [AllowAnonymous]
        public async Task<IActionResult> Register([FromBody] AppObject payload)
        {
            await RegisterLock.WaitAsync();
            try
            {
                var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();

                var model = CryptoUtility.Decrypt<RegisterRequest>(payload.Data1);

                if (model == null)
                {
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SIGNUP_MISSING_FIELDS") });
                }

                // Shop sign-up (customers) is always open. The dashboard sign-up page must be enabled by an admin.
                // Either way the new account is a Customer (below), so FromShop can't be used to gain anything.
                if (setting == null || (!model.FromShop && !setting.ShowDashboardSignup))
                {
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SIGNUP_DISABLED") });
                }

                // all problems at once (each under its field), not one per submit
                var problems = await CheckUserFieldsAsync(model.FirstName, model.Email, model.PhoneNumberWithCode, model.Password ?? "");
                if (problems.Any) return FieldsFailed(problems);

                // CountryId is a required FK. Resolve it from the phone's country if we can,
                // otherwise default to Lebanon, otherwise any country.
                var countryCode = string.IsNullOrWhiteSpace(model.CountryCode) ? "LB" : model.CountryCode;
                var countryId = await _appDbContext.Countries
                    .Where(c => !c.IsDeleted && c.Code.ToLower() == countryCode.ToLower())
                    .Select(c => c.Id).FirstOrDefaultAsync();
                if (countryId == Guid.Empty)
                {
                    countryId = await _appDbContext.Countries
                        .Where(c => !c.IsDeleted && c.Code.ToLower() == "lb")
                        .Select(c => c.Id).FirstOrDefaultAsync();
                }
                if (countryId == Guid.Empty)
                {
                    countryId = await _appDbContext.Countries
                        .Where(c => !c.IsDeleted)
                        .Select(c => c.Id).FirstOrDefaultAsync();
                }

                var user = new ApplicationUser
                {
                    UserName = model.Email,
                    Email = model.Email,
                    FirstName = model.FirstName,
                    LastName = model.LastName,
                    FullName = $"{model.FirstName} {model.LastName}".Trim(),
                    DateOfBirth = model.DateOfBirth,
                    CountryId = countryId,
                    CountryCode = model.CountryCode,
                    PhoneNumberCode = model.PhoneNumberCode,
                    PhoneNumber = model.PhoneNumber,
                    PhoneNumberWithCode = model.PhoneNumberWithCode,
                    PhoneNumberE164 = ToE164(model.PhoneNumberWithCode),
                    // A fresh self-signup has confirmed nothing yet; verification (if required) follows.
                    EmailConfirmed = false,
                    PhoneNumberConfirmed = false,
                    DateCreated = DateTime.UtcNow,
                    DateUpdated = DateTime.UtcNow,
                };

                var result = await _userManager.CreateAsync(user, model.Password);
                if (!result.Succeeded) { return IdentityFailed(result); }

                // Self-signups are always Customers — never trust a client-supplied role.
                if (await _roleManager.RoleExistsAsync(Enums.ApplicationRole.Customer.ToString()))
                {
                    await _userManager.AddToRoleAsync(user, Enums.ApplicationRole.Customer.ToString());
                }

                // Verification / sign-in decision — identical rules to Login. A signup is by email,
                // so the 2FA login channel is email.
                bool needEmailConfirmation = setting.IsEmailVerificationRequired;
                bool needPhoneConfirmation = setting.IsPhoneNumberVerificationRequired;
                var (twoFaEmail, twoFaPhone) = ResolveTwoFactor(setting, user, loginByEmail: true);
                bool needEmailCode = needEmailConfirmation || twoFaEmail;
                bool needPhoneCode = needPhoneConfirmation || twoFaPhone;

                if (needEmailCode || needPhoneCode)
                {
                    await IssueLoginCodesAsync(user, needEmailCode, needPhoneCode);

                    var pending = CryptoUtility.Encrypt(new
                    {
                        authenticated = false,
                        needEmailConfirmation = needEmailCode,
                        needPhoneConfirmation = needPhoneCode,
                        twoFactor = twoFaEmail || twoFaPhone,
                        twoFactorChannel = "Email",
                        user.Id
                    });
                    return Ok(pending);
                }

                // No verification required → sign the new user straight in.
                var signedIn = await CompleteSignInAsync(user, model.Context, "Signup", true);
                await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.Success, "Signup", HttpContext, model.Context);
                return Ok(CryptoUtility.Encrypt(signedIn));
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                RegisterLock.Release();
            }
        }

        static SemaphoreSlim UpdateLock = new SemaphoreSlim(1, 1);
        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> UpdateUser([FromBody] Register model)
        {
            await UpdateLock.WaitAsync();
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(ModelState);

                var user = await _userManager.FindByIdAsync(model.Id.ToString());
                if (user == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }

                // all problems at once (each under its field); the password is not changed here
                var problems = await CheckUserFieldsAsync(model.FirstName, model.Email, model.PhoneNumberWithCode, null, user.Id, user.PhoneNumberWithCode, phoneRequired: false);
                if (problems.Any) return FieldsFailed(problems);

                user.FirstName = model.FirstName;
                user.LastName = model.LastName;
                user.FullName = $"{model.FirstName} {model.LastName}";
                user.Email = model.Email;
                user.UserName = model.Email;
                user.DateOfBirth = model.DateOfBirth;
                user.CountryId = model.CountryId;
                user.CountryCode = model.CountryCode;
                user.PhoneNumberCode = model.PhoneNumberCode;
                user.PhoneNumber = model.PhoneNumber;
                user.PhoneNumberWithCode = model.PhoneNumberWithCode;
                user.PhoneNumberE164 = ToE164(model.PhoneNumberWithCode);
                user.EmailConfirmed = model.EmailConfirmed;
                user.PhoneNumberConfirmed = model.PhoneNumberConfirmed;
                user.DateUpdated = DateTime.UtcNow;

                var updateResult = await _userManager.UpdateAsync(user);
                if (!updateResult.Succeeded)
                    return IdentityFailed(updateResult);

                var rolesChanged = false;
                if (model.Roles != null)
                {
                    var normalizedModelRoles = model.Roles.Select(r => r.Trim()).ToHashSet(StringComparer.OrdinalIgnoreCase);
                    var currentRoles = (await _userManager.GetRolesAsync(user)).Select(r => r.Trim()).ToList();
                    var rolesToRemove = currentRoles.Where(r => !normalizedModelRoles.Contains(r)).ToList();
                    var rolesToAdd = normalizedModelRoles.Where(r => !currentRoles.Contains(r, StringComparer.OrdinalIgnoreCase)).ToList();
                    rolesChanged = rolesToRemove.Any() || rolesToAdd.Any();

                    if (rolesToRemove.Any())
                    {
                        foreach (var role in rolesToRemove)
                        {
                            var roleInDb = await _appDbContext.Roles.FirstOrDefaultAsync(u => u.Name.ToLower() == role.ToLower());
                            if (roleInDb == null)
                            {
                                var template = LocalizationUtility.T(RequestLang, "ROLE_NOT_FOUND");
                                var message = template.Replace("{role}", role);
                                return BadRequest(new { message });
                            }
                            var userRole = await _appDbContext.UserRoles.FirstOrDefaultAsync(u => u.UserId == user.Id && u.RoleId == roleInDb.Id);
                            var removeResult = _appDbContext.UserRoles.Remove(userRole);
                            await _appDbContext.SaveChangesAsync();
                        }
                    }

                    foreach (var role in rolesToAdd)
                    {
                        if (await _roleManager.RoleExistsAsync(role))
                        {
                            var addResult = await _userManager.AddToRoleAsync(user, role);
                            if (!addResult.Succeeded)
                            {
                                var messageTemplate = LocalizationUtility.T(RequestLang, "FAILED_TO_ADD_ROLE");
                                var message = messageTemplate.Replace("{role}", role);
                                return BadRequest(new { message, errors = addResult.Errors });
                            }
                        }
                    }
                }
                if (rolesChanged) await Sessions.RevokeUserAsync(_appDbContext, user.Id, SessionRules.ReasonRolesChanged);
                return Ok(new { message = "User updated successfully." });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                UpdateLock.Release();
            }
        }

        static SemaphoreSlim ChangePasswordLock = new SemaphoreSlim(1, 1);
        [HttpPost("ChangePassword")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordViewModel model)
        {
            await ChangePasswordLock.WaitAsync();
            try
            {
                if (string.IsNullOrWhiteSpace(model.NewPassword)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PASSWORD_REQUIRED") }); }
                var user = await _userManager.FindByIdAsync(model.UserId);
                if (user == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }

                // Remove old password if required or use ChangePasswordAsync with current password
                var removeResult = await _userManager.RemovePasswordAsync(user);
                if (!removeResult.Succeeded) { return IdentityFailed(removeResult); }
                var addResult = await _userManager.AddPasswordAsync(user, model.NewPassword);
                if (!addResult.Succeeded) { return IdentityFailed(addResult); }
                await PasswordChanges.CancelForUserAsync(_appDbContext, user.Id, false);
                await Sessions.RevokeUserAsync(_appDbContext, user.Id, SessionRules.ReasonPasswordChanged);
                return Ok(new { message = "Password changed successfully." });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                ChangePasswordLock.Release();
            }
        }


        static SemaphoreSlim ChangeMyPasswordLock = new SemaphoreSlim(1, 1);
        [HttpPost("ChangeMyPassword")]
        [Authorize]
        public async Task<IActionResult> ChangeMyPassword([FromBody] AppObject payload)
        {
            await ChangeMyPasswordLock.WaitAsync();
            try
            {
                var model = CryptoUtility.Decrypt<ChangeMyPasswordRequest>(payload.Data1);

                if (string.IsNullOrWhiteSpace(model.CurrentPassword) || string.IsNullOrWhiteSpace(model.NewPassword))
                {
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PASSWORD_REQUIRED") });
                }

                // Password policy (same rule as reset-password).
                var passwordRegex = new Regex(@"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$");
                if (!passwordRegex.IsMatch(model.NewPassword))
                {
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PASSWORD_POLICY_NOT_MET") });
                }

                var user = await _userManager.GetUserAsync(User);
                if (user == null || user.IsDeleted || user.IsDisabled)
                {
                    return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") });
                }

                // 1) "Confirm it's you": a fresh code to the owner's e-mail / phone (the current password
                //    alone is not enough — whoever uses the account may know it).
                if (!await Sessions.HasStepUpAsync(_appDbContext, User))
                    return StatusCode(403, new { code = "STEP_UP_REQUIRED", message = LocalizationUtility.T(RequestLang, "STEP_UP_REQUIRED") });

                // 2) The current password must be right (counts toward the account lock).
                if (!await _userManager.CheckPasswordAsync(user, model.CurrentPassword))
                {
                    await _protection.RegisterFailureAsync(user, "Change password — wrong current password", null);
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "CURRENT_PASSWORD_INCORRECT") });
                }

                // 3) From a NEW sign-in (Auth:NewSessionHours): it waits Auth:PasswordHoldHours; the owner
                //    is alerted and can cancel it. (Someone who just got in can't lock the owner out.)
                var current = await Sessions.CurrentAsync(_appDbContext, User);
                if (SessionRules.PasswordChangeWaits(current?.CreatedUtc, DateTime.UtcNow, AuthSettings.NewSessionAge(_configuration)))
                {
                    foreach (var v in _userManager.PasswordValidators)
                    {
                        var check = await v.ValidateAsync(_userManager, user, model.NewPassword);
                        if (!check.Succeeded) return BadRequest(new { message = string.Join(" ", check.Errors.Select(e => e.Description)) });
                    }
                    var held = await PasswordChanges.CreateAsync(_appDbContext, _configuration, _userManager, user, model.NewPassword, current, HttpContext.Connection.RemoteIpAddress?.ToString());
                    var at = DateTimeUtility.Local(held.Request.AppliesAtUtc);
                    return Ok(new
                    {
                        pending = true,
                        appliesAt = at,
                        message = LocalizationUtility.T(RequestLang, "PASSWORD_CHANGE_PENDING", new() { { "time", at } }),
                    });
                }

                // Verifies CurrentPassword again and applies the new one now.
                var result = await _userManager.ChangePasswordAsync(user, model.CurrentPassword, model.NewPassword);
                if (!result.Succeeded)
                {
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "CURRENT_PASSWORD_INCORRECT") });
                }
                await PasswordChanges.CancelForUserAsync(_appDbContext, user.Id, false);
                await PasswordChanges.AlertChangedAsync(_appDbContext, _configuration, user, current?.DeviceName, HttpContext.Connection.RemoteIpAddress?.ToString());

                await Sessions.RevokeUserAsync(_appDbContext, user.Id, SessionRules.ReasonPasswordChanged, Sessions.SidOf(User));
                await Sessions.RefreshCookieAsync(_signInManager, HttpContext, user); // new security stamp, same session
                return Ok(new { message = LocalizationUtility.T(RequestLang, "PASSWORD_CHANGED") });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                ChangeMyPasswordLock.Release();
            }
        }

        // --- Login helpers (shared by password login, verify, and passwordless OTP login) ---

        // Signs the user in on THIS device: a session row (Helpers/Sessions.cs) + the website cookie
        // carrying its id. The mobile app also gets a short access token and a refresh token.
        // Returns the response body (to encrypt). Every sign-in goes through here.
        private async Task<object> CompleteSignInAsync(ApplicationUser user, LoginContext ctx, string method, bool? rememberMe)
        {
            var kind = SessionRules.KindOf(ctx?.Platform, ctx?.DeviceType);
            var created = await Sessions.CreateAsync(_appDbContext, _configuration, HttpContext, user, kind, method, rememberMe ?? true, ctx);
            await Sessions.SignInCookieAsync(_signInManager, user, created.Session);
            if (kind != SessionRules.KindMobile)
                // The website never receives a bearer token: its sign-in lives in the HttpOnly cookie only.
                return new { authenticated = true, needEmailConfirmation = false, needPhoneConfirmation = false };

            var now = DateTime.UtcNow;
            var roles = await _userManager.GetRolesAsync(user);
            var (token, seconds) = Sessions.IssueAccessToken(_configuration, user, roles, created.Session, now);
            created.Session.AccessIssuedUtc = now;
            await _appDbContext.SaveChangesAsync();
            return new
            {
                authenticated = true,
                needEmailConfirmation = false,
                needPhoneConfirmation = false,
                token,
                expiresIn = seconds / 60,                       // minutes (kept for older app versions)
                expiresInSeconds = seconds,
                refreshToken = created.RefreshToken,            // POST /api/Auth/Refresh { refreshToken } before the token expires
                refreshExpiresInSeconds = created.RefreshSeconds,
                sessionId = created.Session.Id,
            };
        }

        // Treat an identifier containing '@' as an email; otherwise a phone number.
        private static bool LooksLikeEmail(string identifier) =>
            !string.IsNullOrWhiteSpace(identifier) && identifier.Contains('@');

        // Canonical E.164 form of a phone number: '+' followed by digits only (e.g. "+9613964943").
        // Returns null for values too short to be a real number.
        private static string ToE164(string phone)
        {
            if (string.IsNullOrWhiteSpace(phone)) { return null; }
            var digits = new string(phone.Where(char.IsDigit).ToArray());
            return digits.Length >= 6 ? "+" + digits : null;
        }

        // Resolve a user from the login identifier — by email, or by phone number. Phone matching is
        // done on the canonical E.164 column, with a fallback to the legacy formatted column (digits
        // only, tolerant of '+', spaces, dashes and parentheses) so pre-backfill rows still resolve.
        private async Task<ApplicationUser> FindUserByIdentifierAsync(string identifier, bool byEmail)
        {
            if (string.IsNullOrWhiteSpace(identifier)) { return null; }

            if (byEmail)
            {
                return await _userManager.FindByEmailAsync(identifier.Trim());
            }

            var digits = new string(identifier.Where(char.IsDigit).ToArray());
            if (digits.Length < 6) { return null; }
            var e164 = "+" + digits;

            return await _appDbContext.Users.FirstOrDefaultAsync(u =>
                u.PhoneNumberE164 == e164 ||
                (u.PhoneNumberWithCode != null &&
                 u.PhoneNumberWithCode
                    .Replace("+", "").Replace(" ", "").Replace("-", "").Replace("(", "").Replace(")", "") == digits));
        }

        // Which 2FA code types a login must satisfy, from the mode + how the user logged in.
        // Falls back to an email code if a phone code is called for but the account has no phone,
        // so 2FA can never lock a user out.
        private static (bool email, bool phone) ResolveTwoFactor(Setting setting, ApplicationUser user, bool loginByEmail)
        {
            bool email = false, phone = false;
            if (setting != null)
            {
                switch (setting.TwoFactorMode)
                {
                    case TwoFactorMode.Email: email = true; break;
                    case TwoFactorMode.Phone: phone = true; break;
                    case TwoFactorMode.BasedOnLoginType:
                        if (loginByEmail) { email = true; } else { phone = true; }
                        break;
                    case TwoFactorMode.Off:
                    default:
                        break;
                }
            }

            if (phone && string.IsNullOrWhiteSpace(user?.PhoneNumberWithCode)) { phone = false; email = true; }
            return (email, phone);
        }

        // Send whichever verification codes a pending login needs. Best-effort: a phone send never
        // throws; a failed email send surfaces as an exception the caller already guards.
        private async Task IssueLoginCodesAsync(ApplicationUser user, bool needEmailCode, bool needPhoneCode)
        {
            if (needEmailCode)
            {
                var code = await _verificationUtility.CreateVerificationCodeAsync(user.Id, VerificationType.Email);
                var appName = _configuration["SettingName"] ?? "Hyve App";
                var html = EmailTemplateHelper.BuildVerificationEmail(RequestLang, user.FullName, code, appName);
                var subject = LocalizationUtility.T(RequestLang, "EMAIL_VERIFY_SUBJECT", new() { { "app", appName } });
                await _emailUtility.SendAsync(user.Email, subject, html);
            }

            if (needPhoneCode)
            {
                var code = await _verificationUtility.CreateVerificationCodeAsync(user.Id, VerificationType.Phone);
                await PhoneMessageUtility.SendVerificationCodeAsync(_configuration, RequestLang, user.PhoneNumberWithCode, code);
            }
        }

        // ---- failed sign-in protection: the two refusals (see LoginProtection)
        private IActionResult LockedResult(int minutes) => Unauthorized(new
        {
            message = LocalizationUtility.T(RequestLang, "ACCOUNT_LOCKED", new() { { "minutes", minutes.ToString() } }),
            code = "ACCOUNT_LOCKED",
            retryAfterMinutes = minutes,
        });

        // Too many codes requested: the exact wait drives the countdown on the resend button.
        private IActionResult RateLimitedResult(VerificationRateLimitResult r) => StatusCode(429, new
        {
            message = LocalizationUtility.T(RequestLang, r.ErrorMessageKey),
            code = "RATE_LIMITED",
            retryAfterSeconds = r.RetryAfter is TimeSpan w ? (int)Math.Ceiling(w.TotalSeconds) : 300,
        });

        private IActionResult IpBlockedResult(int minutes) => StatusCode(429, new
        {
            message = LocalizationUtility.T(RequestLang, "IP_BLOCKED", new() { { "minutes", minutes.ToString() } }),
            code = "IP_BLOCKED",
            retryAfterMinutes = minutes,
        });

        static SemaphoreSlim LoginLock = new SemaphoreSlim(1, 1);
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] AppObject payload)
        {
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                var model = CryptoUtility.Decrypt<Login>(payload.Data1);

                // Identifier can be an email or a phone number (Identifier wins over legacy Email).
                var identifier = (string.IsNullOrWhiteSpace(model.Identifier) ? model.Email : model.Identifier)?.Trim();
                if (string.IsNullOrWhiteSpace(identifier))
                {
                    return Unauthorized(new { message = LocalizationUtility.T(RequestLang, "INVALID_CREDENTIALS") });
                }
                bool loginByEmail = LooksLikeEmail(identifier);

                // Too many failed sign-ins from this IP → refuse before touching any account.
                if (await _protection.IpBlockedMinutesAsync(model.Context) is int ipMinutes)
                {
                    await _loginAuditUtility.LogAsync(null, identifier, LoginResult.BlockedIp, "Refused — IP blocked", HttpContext, model.Context);
                    return IpBlockedResult(ipMinutes);
                }

                // Load system settings and enforce which password-login methods are allowed.
                var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();
                bool methodAllowed = loginByEmail
                    ? (setting?.AllowEmailPasswordLogin ?? true)
                    : (setting?.AllowPhonePasswordLogin ?? false);
                if (!methodAllowed)
                {
                    await _loginAuditUtility.LogAsync(null, identifier, LoginResult.Failed, "Login method disabled", HttpContext, model.Context);
                    return Unauthorized(new { message = LocalizationUtility.T(RequestLang, "LOGIN_METHOD_DISABLED") });
                }

                var user = await FindUserByIdentifierAsync(identifier, loginByEmail);
                if (user == null || user.IsDeleted || user.IsDisabled)
                {
                    await _loginAuditUtility.LogAsync(null, identifier, LoginResult.Failed, "Unknown identifier", HttpContext, model.Context);
                    return Unauthorized(new { message = LocalizationUtility.T(RequestLang, "INVALID_CREDENTIALS") });
                }

                // Locked after too many failures → refuse (the password is not even checked).
                if (_protection.LockedMinutes(user) is int lockedMinutes)
                {
                    await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.Locked, "Refused — account locked", HttpContext, model.Context);
                    return LockedResult(lockedMinutes);
                }

                // Validate password WITHOUT signing in
                var passwordValid = await _userManager.CheckPasswordAsync(user, model.Password);
                if (!passwordValid)
                {
                    // Counts toward the account lock; the failure that locks it says so.
                    if (await _protection.RegisterFailureAsync(user, "Incorrect Password", model.Context) is int lockMinutes)
                        return LockedResult(lockMinutes);
                    return Unauthorized(new { message = LocalizationUtility.T(RequestLang, "INVALID_CREDENTIALS") });
                }

                // First-time account confirmation (until the flag is set on the user)…
                bool needEmailConfirmation = setting != null && setting.IsEmailVerificationRequired && !user.EmailConfirmed;
                bool needPhoneConfirmation = setting != null && setting.IsPhoneNumberVerificationRequired && !user.PhoneNumberConfirmed;
                // …plus per-login 2FA (every login), by the configured mode.
                var (twoFaEmail, twoFaPhone) = ResolveTwoFactor(setting, user, loginByEmail);

                bool needEmailCode = needEmailConfirmation || twoFaEmail;
                bool needPhoneCode = needPhoneConfirmation || twoFaPhone;

                // DO NOT LOGIN if any verification / 2FA is required — issue codes and go pending.
                if (needEmailCode || needPhoneCode)
                {
                    await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.VerificationRequired, (twoFaEmail || twoFaPhone) ? "Two-factor required" : "Verification required", HttpContext, model.Context);
                    await IssueLoginCodesAsync(user, needEmailCode, needPhoneCode);

                    var output = CryptoUtility.Encrypt(new
                    {
                        authenticated = false,
                        needEmailConfirmation = needEmailCode,
                        needPhoneConfirmation = needPhoneCode,
                        twoFactor = twoFaEmail || twoFaPhone,
                        // Tells verify which channel to demand when mode = BasedOnLoginType.
                        twoFactorChannel = loginByEmail ? "Email" : "Phone",
                        user.Id
                    });

                    return Ok(output);
                }

                // Now and ONLY now → sign in
                await _protection.ResetAsync(user);
                var signedIn = await CompleteSignInAsync(user, model.Context, "Password", model.RememberMe);
                await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.Success, null, HttpContext, model.Context);
                return Ok(CryptoUtility.Encrypt(signedIn));
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }

        // Signs THIS device out: its session is ended on the server (the cookie / tokens stop working
        // everywhere at once), then the cookie is removed. Allowed when already signed out (no error).
        [AllowAnonymous]
        [HttpPost("logout")]
        public async Task<IActionResult> Logout()
        {
            try
            {
                var sid = await HyveReactApp.Controllers.Custom.AuthController.AnySidAsync(HttpContext, _appDbContext, null);
                if (sid is Guid g) await Sessions.RevokeAsync(_appDbContext, g, SessionRules.ReasonSignedOut);
            }
            catch { /* still remove the cookie below */ }
            await _signInManager.SignOutAsync();
            return Ok();
        }

        static SemaphoreSlim MeLock = new SemaphoreSlim(1, 1);
        [HttpGet("me")]
        public async Task<IActionResult> MeAsync()
        {
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                // (a refused cookie adds X-Auth-Reason to this and every response — Sessions.RejectAsync)
                return Ok(User.Identity?.IsAuthenticated);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }

        static SemaphoreSlim GetFormDataLock = new SemaphoreSlim(1, 1);
        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                Guid? langId = await GetLangId();
                var Countries = await BuildTranslatedCountry(langId);
                var Roles = Enum.GetValues(typeof(Enums.ApplicationRole)).Cast<Enums.ApplicationRole>().Where(u => u != Enums.ApplicationRole.SuperUser).Select(e => new { id = (int)e, name = e.GetDescription() });
                return Ok(new
                {
                    Countries,
                    Roles,
                });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetFormDataLock.Release();
            }
        }

        static SemaphoreSlim GetPagedLock = new SemaphoreSlim(1, 1);
        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> GetPaged([FromBody] UserPagingModel paging)
        {
            await GetPagedLock.WaitAsync();
            try
            {
                var loggedInUser = await _userManager.GetUserAsync(User);
                if (loggedInUser == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }
                var loggedInUserId = loggedInUser.Id;
                var query = _userManager.Users.Include(u => u.UserRoles).ThenInclude(ur => ur.Role).Where(u => u.Id != loggedInUserId);

                if (!string.IsNullOrWhiteSpace(paging.FullName)) { query = query.Where(u => u.FullName.ToLower().Contains(paging.FullName.ToLower())); }
                if (!string.IsNullOrWhiteSpace(paging.Email)) { query = query.Where(u => u.Email.ToLower().Contains(paging.Email.ToLower())); }
                if (!string.IsNullOrWhiteSpace(paging.PhoneNumber)) { query = query.Where(u => u.PhoneNumberWithCode.Replace(" ", "").Contains(paging.PhoneNumber.Replace(" ", ""))); }
                if (paging.CountryId.HasValue) { query = query.Where(u => u.CountryId == paging.CountryId.Value); }
                if (paging.DateOfBirth.HasValue) { query = query.Where(u => u.DateOfBirth.Date == paging.DateOfBirth.Value.Date); }
                if (paging.Roles != null && paging.Roles.Any()) { query = query.Where(u => u.UserRoles.Any(ur => paging.Roles.Contains(ur.Role.Name))); }

                var loggedInUserRoles = (await _appDbContext.UserRoles.Include(ur => ur.Role).Where(ur => ur.UserId == loggedInUserId).ToListAsync()).Select(ur => ur.Role.Name);
                if (!loggedInUserRoles.Contains(Enums.ApplicationRole.SuperUser.ToString()) && loggedInUserRoles.Contains(Enums.ApplicationRole.Admin.ToString()))
                {
                    query = query.Where(u => !u.UserRoles.Any(ur => ur.Role.Name == Enums.ApplicationRole.SuperUser.ToString()) && !u.IsDeleted);
                }

                var totalUsers = await query.CountAsync();
                var nowOffset = DateTimeOffset.UtcNow;
                var users = await query.OrderByDescending(u => u.DateCreated).Skip((paging.PageNumber - 1) * paging.PageSize).Take(paging.PageSize)
                    .Select(u => new ApplicationUser
                    {
                        Id = u.Id,
                        UserName = u.UserName,
                        Email = u.Email,
                        FullName = u.FullName,
                        FirstName = u.FirstName,
                        LastName = u.LastName,
                        DateOfBirth = u.DateOfBirth,
                        CountryId = u.CountryId,
                        PhoneNumberWithCode = u.PhoneNumberWithCode,
                        CountryCode = u.CountryCode,
                        PhoneNumberCode = u.PhoneNumberCode,
                        CreatedDate = DateTimeUtility.ConvertUtcToLocalFormatted(u.DateCreated, "yyyy-MM-dd hh:mm tt"),
                        LockedUntil = u.LockoutEnd != null && u.LockoutEnd > nowOffset ? DateTimeUtility.ConvertUtcToLocalFormatted(u.LockoutEnd.Value.UtcDateTime, "yyyy-MM-dd hh:mm tt") : null,
                        PhoneNumberConfirmed = u.PhoneNumberConfirmed,
                        EmailConfirmed = u.EmailConfirmed,
                        IsDisabled = u.IsDisabled,
                        IsDeleted = u.IsDeleted,
                        Roles = u.UserRoles.Select(ur => ur.Role.Name).ToList()
                    }).ToListAsync();

                var result = new PagingModel<ApplicationUser>
                {
                    PageNumber = paging.PageNumber,
                    PageSize = paging.PageSize,
                    TotalCount = totalUsers,
                    Items = users
                };

                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetPagedLock.Release();
            }
        }

        // Lightweight type-ahead search for pickers (e.g. "select a customer" on other pages).
        // Matches full name OR email in one query, capped to a small result set — unlike
        // GetPaged, which ANDs FullName/Email as independent filters for the admin list/grid.
        [HttpGet("QuickSearch")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> QuickSearch([FromQuery] string query, [FromQuery] int take = 10)
        {
            if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 2)
            {
                return Ok(new List<object>());
            }

            var normalizedQuery = query.Trim().ToLower();
            var boundedTake = Math.Clamp(take, 1, 25);

            var users = await _userManager.Users
                .Where(u => !u.IsDeleted && (u.FullName.ToLower().Contains(normalizedQuery) || u.Email.ToLower().Contains(normalizedQuery)))
                .OrderBy(u => u.FullName)
                .Take(boundedTake)
                .Select(u => new
                {
                    id = u.Id,
                    fullName = u.FullName,
                    email = u.Email,
                    phoneNumberWithCode = u.PhoneNumberWithCode
                })
                .ToListAsync();

            return Ok(users);
        }

        static SemaphoreSlim DeleteLock = new SemaphoreSlim(1, 1);
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Delete")]
        public async Task<IActionResult> Delete([FromBody] ApplicationUser model)
        {
            await DeleteLock.WaitAsync();
            try
            {
                var user = await _userManager.FindByIdAsync(model.Id.ToString());
                if (user == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }
                user.IsDeleted = true;
                var updateResult = await _userManager.UpdateAsync(user);
                if (!updateResult.Succeeded) { return IdentityFailed(updateResult); }
                await Sessions.RevokeUserAsync(_appDbContext, user.Id, SessionRules.ReasonAccountDeleted);
                return Ok(new { message = "User deleted successfully" });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                DeleteLock.Release();
            }
        }

        static SemaphoreSlim RestoreLock = new SemaphoreSlim(1, 1);
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public async Task<IActionResult> Restore([FromBody] ApplicationUser model)
        {
            await RestoreLock.WaitAsync();
            try
            {
                var user = await _userManager.FindByIdAsync(model.Id.ToString());
                if (user == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }
                user.IsDeleted = false;
                var updateResult = await _userManager.UpdateAsync(user);
                if (!updateResult.Succeeded) { return IdentityFailed(updateResult); }
                return Ok(new { message = "User restored successfully" });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                RestoreLock.Release();
            }
        }

        // Lift a failed-sign-in lock (Users → Unlock). Also clears the failure counter.
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Unlock")]
        public async Task<IActionResult> Unlock([FromBody] ApplicationUser model)
        {
            var user = await _userManager.FindByIdAsync(model.Id.ToString());
            if (user == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }
            await _protection.ResetAsync(user);
            return Ok(new { message = LocalizationUtility.T(RequestLang, "ACCOUNT_UNLOCKED") });
        }

        static SemaphoreSlim EnableDisableLock = new SemaphoreSlim(1, 1);
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public async Task<IActionResult> EnableDisable([FromBody] ApplicationUser model)
        {
            await EnableDisableLock.WaitAsync();
            try
            {
                var user = await _userManager.FindByIdAsync(model.Id.ToString());
                if (user == null) { return NotFound(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }
                user.IsDisabled = !user.IsDisabled;
                var updateResult = await _userManager.UpdateAsync(user);
                if (!updateResult.Succeeded) { return IdentityFailed(updateResult); }
                if (user.IsDisabled) await Sessions.RevokeUserAsync(_appDbContext, user.Id, SessionRules.ReasonAccountDisabled);
                return Ok(new { message = "User enabled/disabled successfully" });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                EnableDisableLock.Release();
            }
        }

        static SemaphoreSlim GetLoggedInUserLock = new SemaphoreSlim(1, 1);
        [Authorize]
        [HttpGet("GetLoggedInUser")]
        public async Task<IActionResult> GetLoggedInUserAsync()
        {
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                var user = await _userManager.GetUserAsync(User);
                if (user == null || user.IsDeleted || user.IsDisabled) { return Unauthorized(); }
                var roles = await _userManager.GetRolesAsync(user);
                //var languages = await _appDbContext.Languages.Where(u => !u.IsDeleted && !u.IsDisabled).ToListAsync();

                var result = new
                {
                    user.Id,
                    user.UserName,
                    user.Email,
                    user.FullName,
                    user.PhoneNumber,
                    user.CountryCode,
                    user.PhoneNumberWithCode,
                    user.FirstName,
                    user.LastName,
                    user.DateOfBirth,
                    user.DateCreated,
                    user.DateUpdated,
                    Roles = roles,
                    //Languages = languages,
                };

                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }

        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("verify")]
        [AllowAnonymous]
        public async Task<IActionResult> Verify([FromBody] AppObject payload)
        {
            var model = CryptoUtility.Decrypt<VerifyAccountRequest>(payload.Data1);

            var user = await _userManager.FindByIdAsync(model.UserId.ToString());
            if (user == null || user.IsDeleted || user.IsDisabled) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }
            if (await _protection.IpBlockedMinutesAsync(model.Context) is int ipMinutes) { return IpBlockedResult(ipMinutes); }
            if (_protection.LockedMinutes(user) is int lockedMinutes) { return LockedResult(lockedMinutes); }

            var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();

            // Recompute exactly what this login must satisfy — server-authoritative, never trusting
            // the client. First-time account confirmation…
            bool needEmailConfirmation = setting != null && setting.IsEmailVerificationRequired && !user.EmailConfirmed;
            bool needPhoneConfirmation = setting != null && setting.IsPhoneNumberVerificationRequired && !user.PhoneNumberConfirmed;
            // …plus per-login 2FA. For BasedOnLoginType, the channel is echoed back from login; a
            // wrong value can't grant access (the user can only hold a code for the channel a code
            // was actually sent to).
            bool loginByEmail = !string.Equals(model.TwoFactorChannel, "Phone", StringComparison.OrdinalIgnoreCase);
            var (twoFaEmail, twoFaPhone) = ResolveTwoFactor(setting, user, loginByEmail);

            bool needEmailCode = needEmailConfirmation || twoFaEmail;
            bool needPhoneCode = needPhoneConfirmation || twoFaPhone;

            // SECURITY: verify may only sign a user in when it actually validates a required factor.
            // If nothing is required, this login would never have been sent to /verify in the first
            // place — refuse, so /verify can never become a password-less back door.
            if (!needEmailCode && !needPhoneCode)
            {
                return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_OR_EXPIRED_EMAIL_CODE") });
            }

            if (needEmailCode && string.IsNullOrWhiteSpace(model.EmailCode)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_OR_EXPIRED_EMAIL_CODE") }); }
            if (needPhoneCode && string.IsNullOrWhiteSpace(model.PhoneCode)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_OR_EXPIRED_PHONE_CODE") }); }

            // =====================
            // EMAIL CODE (confirmation and/or 2FA)
            // =====================
            if (needEmailCode)
            {
                var emailCode = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.Email && x.Code == model.EmailCode && !x.IsUsed && x.ExpireAt > DateTime.UtcNow).OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
                if (emailCode == null) { return await WrongCodeAsync(user, VerificationType.Email, "INVALID_OR_EXPIRED_EMAIL_CODE", "Wrong e-mail code", model.Context); }

                emailCode.IsUsed = true;
                user.EmailConfirmed = true;
            }

            // =====================
            // PHONE CODE (confirmation and/or 2FA)
            // =====================
            if (needPhoneCode)
            {
                var phoneCode = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.Phone && x.Code == model.PhoneCode && !x.IsUsed && x.ExpireAt > DateTime.UtcNow).OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
                if (phoneCode == null) { return await WrongCodeAsync(user, VerificationType.Phone, "INVALID_OR_EXPIRED_PHONE_CODE", "Wrong phone code", model.Context); }

                phoneCode.IsUsed = true;
                user.PhoneNumberConfirmed = true;
            }

            await _appDbContext.SaveChangesAsync();
            await _userManager.UpdateAsync(user);
            await _protection.ResetAsync(user);

            // NOW user is verified → sign in
            var signedIn = await CompleteSignInAsync(user, model.Context, "Verify", model.RememberMe);
            await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.Success, "Verified", HttpContext, model.Context);
            return Ok(CryptoUtility.Encrypt(signedIn));
        }

        // A wrong sign-in code: counts toward the account lock, and cancels the code after too many tries.
        private async Task<IActionResult> WrongCodeAsync(ApplicationUser user, VerificationType type, string invalidKey, string reason, LoginContext context)
        {
            var cancelled = await _protection.RegisterWrongCodeAsync(user.Id, type);
            if (await _protection.RegisterFailureAsync(user, reason, context) is int lockMinutes) return LockedResult(lockMinutes);
            return BadRequest(new
            {
                message = LocalizationUtility.T(RequestLang, cancelled ? "CODE_TOO_MANY_ATTEMPTS" : invalidKey),
                code = cancelled ? "CODE_CANCELLED" : "INVALID_CODE",
            });
        }

        // =============================================================================
        // PASSWORDLESS OTP LOGIN  (no password — the one-time code IS the credential)
        // =============================================================================

        static SemaphoreSlim LoginOtpLock = new SemaphoreSlim(1, 1);

        // Step 1 — request a login code by email or phone. Always returns a generic success so it
        // cannot be used to probe which accounts exist (user enumeration).
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("login-otp/request")]
        [AllowAnonymous]
        public async Task<IActionResult> LoginOtpRequest([FromBody] AppObject payload)
        {
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                var model = CryptoUtility.Decrypt<OtpLoginRequest>(payload.Data1);

                bool isEmail = string.Equals(model.Method, "EmailOtp", StringComparison.OrdinalIgnoreCase);
                bool isPhone = string.Equals(model.Method, "PhoneOtp", StringComparison.OrdinalIgnoreCase);
                if (!isEmail && !isPhone) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_CREDENTIALS") }); }

                var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();
                bool allowed = isEmail ? (setting?.AllowEmailOtpLogin ?? false) : (setting?.AllowPhoneOtpLogin ?? false);
                if (!allowed) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "LOGIN_METHOD_DISABLED") }); }

                // Uniform response whether or not the account exists / is sendable.
                var generic = CryptoUtility.Encrypt(new { success = true, resendAfterSeconds = VerificationUtility.ResendCooldownSeconds });

                if (await _protection.IpBlockedMinutesAsync(null) is int ipMinutes) { return IpBlockedResult(ipMinutes); }
                var user = await FindUserByIdentifierAsync(model.Identifier, isEmail);
                if (user == null || user.IsDeleted || user.IsDisabled) { return Ok(generic); }
                if (_protection.LockedMinutes(user) != null) { return Ok(generic); }

                var type = isEmail ? VerificationType.Email : VerificationType.Phone;

                // Rate-limit; if blocked, silently skip sending (still generic success) so the
                // response never reveals account state or throttling.
                var rateLimit = await _verificationUtility.CheckRateLimitAsync(user.Id, type);
                if (rateLimit.IsBlocked)
                {
                    return Ok(CryptoUtility.Encrypt(new { success = true, resendAfterSeconds = (int)Math.Ceiling((rateLimit.RetryAfter ?? TimeSpan.FromMinutes(1)).TotalSeconds) }));
                }

                var oldCodes = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == type && !x.IsUsed).ToListAsync();
                foreach (var c in oldCodes) { c.IsUsed = true; }

                var code = await _verificationUtility.CreateVerificationCodeAsync(user.Id, type);
                if (isEmail)
                {
                    var appName = _configuration["SettingName"] ?? "Hyve App";
                    var html = EmailTemplateHelper.BuildVerificationEmail(RequestLang, user.FullName, code, appName);
                    var subject = LocalizationUtility.T(RequestLang, "EMAIL_VERIFY_SUBJECT", new() { { "app", appName } });
                    await _emailUtility.SendAsync(user.Email, subject, html);
                }
                else
                {
                    await PhoneMessageUtility.SendVerificationCodeAsync(_configuration, RequestLang, user.PhoneNumberWithCode, code);
                }

                await _appDbContext.SaveChangesAsync();
                return Ok(generic);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }

        // Step 2 — submit the code. A valid, unused, unexpired code signs the user in and issues the
        // JWT. Passwordless OTP is self-verifying, so no extra 2FA is layered on top.
        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("login-otp/verify")]
        [AllowAnonymous]
        public async Task<IActionResult> LoginOtpVerify([FromBody] AppObject payload)
        {
            var model = CryptoUtility.Decrypt<OtpLoginVerify>(payload.Data1);

            bool isEmail = string.Equals(model.Method, "EmailOtp", StringComparison.OrdinalIgnoreCase);
            bool isPhone = string.Equals(model.Method, "PhoneOtp", StringComparison.OrdinalIgnoreCase);
            if (!isEmail && !isPhone) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_CREDENTIALS") }); }

            var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();
            bool allowed = isEmail ? (setting?.AllowEmailOtpLogin ?? false) : (setting?.AllowPhoneOtpLogin ?? false);
            if (!allowed) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "LOGIN_METHOD_DISABLED") }); }

            var invalidKey = isEmail ? "INVALID_OR_EXPIRED_EMAIL_CODE" : "INVALID_OR_EXPIRED_PHONE_CODE";
            if (await _protection.IpBlockedMinutesAsync(model.Context) is int ipMinutes) { return IpBlockedResult(ipMinutes); }
            var user = await FindUserByIdentifierAsync(model.Identifier, isEmail);
            if (user == null || user.IsDeleted || user.IsDisabled)
            {
                await _loginAuditUtility.LogAsync(null, model.Identifier, LoginResult.Failed, "OTP login — unknown identifier", HttpContext, model.Context);
                return BadRequest(new { message = LocalizationUtility.T(RequestLang, invalidKey) });
            }

            if (_protection.LockedMinutes(user) is int lockedMinutes)
            {
                await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.Locked, "Refused — account locked", HttpContext, model.Context);
                return LockedResult(lockedMinutes);
            }

            var type = isEmail ? VerificationType.Email : VerificationType.Phone;
            var codeRow = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == type && x.Code == model.Code && !x.IsUsed && x.ExpireAt > DateTime.UtcNow).OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
            if (codeRow == null)
            {
                return await WrongCodeAsync(user, type, invalidKey, "OTP login — bad code", model.Context);
            }

            codeRow.IsUsed = true;
            // Proving control of the channel also confirms it.
            if (isEmail) { user.EmailConfirmed = true; } else { user.PhoneNumberConfirmed = true; }
            await _appDbContext.SaveChangesAsync();
            await _userManager.UpdateAsync(user);
            await _protection.ResetAsync(user);

            var signedIn = await CompleteSignInAsync(user, model.Context, "Otp", model.RememberMe);
            await _loginAuditUtility.LogAsync(user.Id, user.UserName, LoginResult.Success, "OTP login", HttpContext, model.Context);
            return Ok(CryptoUtility.Encrypt(signedIn));
        }

        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("resend-verification-code")]
        [AllowAnonymous]
        public async Task<IActionResult> ResendVerificationCode([FromBody] AppObject payload)
        {
            var model = CryptoUtility.Decrypt<ResendVerificationRequest>(payload.Data1);

            var user = await _userManager.FindByIdAsync(model.UserId.ToString());
            if (user == null || user.IsDeleted || user.IsDisabled) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }

            var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();
            if (setting == null) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SETTINGS_NOT_FOUND") }); }

            // =====================
            // EMAIL VERIFICATION
            // =====================
            // 2FA can require fresh codes even for an already-confirmed account.
            bool twoFaUsesEmail = setting.TwoFactorMode == TwoFactorMode.Email || setting.TwoFactorMode == TwoFactorMode.BasedOnLoginType;
            bool twoFaUsesPhone = setting.TwoFactorMode == TwoFactorMode.Phone || setting.TwoFactorMode == TwoFactorMode.BasedOnLoginType;

            if (model.ResendEmail)
            {
                // With email 2FA on, a confirmed user still needs a fresh login code, so don't block.
                if (user.EmailConfirmed && !twoFaUsesEmail) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "EMAIL_ALREADY_VERIFIED") }); }
                var rateLimit = await _verificationUtility.CheckRateLimitAsync(user.Id, VerificationType.Email);
                if (rateLimit.IsBlocked) { return RateLimitedResult(rateLimit); }
                var oldEmailCodes = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.Email && !x.IsUsed).ToListAsync();
                foreach (var c in oldEmailCodes) { c.IsUsed = true; }
                var code = await _verificationUtility.CreateVerificationCodeAsync(user.Id, VerificationType.Email);
                var appName = _configuration["SettingName"] ?? "Hyve App";
                var html = EmailTemplateHelper.BuildVerificationEmail(RequestLang, user.FullName, code, appName);
                var subject = LocalizationUtility.T(RequestLang, "EMAIL_VERIFY_SUBJECT", new() { { "app", appName } });
                await _emailUtility.SendAsync(user.Email, subject, html);
            }

            // =====================
            // PHONE VERIFICATION
            // =====================
            if (model.ResendPhone)
            {
                if (user.PhoneNumberConfirmed && !twoFaUsesPhone) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PHONE_ALREADY_VERIFIED") }); }
                var rateLimit = await _verificationUtility.CheckRateLimitAsync(user.Id, VerificationType.Phone);
                if (rateLimit.IsBlocked) { return RateLimitedResult(rateLimit); }
                var oldPhoneCodes = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.Phone && !x.IsUsed).ToListAsync();
                foreach (var c in oldPhoneCodes) { c.IsUsed = true; }
                var code = await _verificationUtility.CreateVerificationCodeAsync(user.Id, VerificationType.Phone);
                await PhoneMessageUtility.SendVerificationCodeAsync(_configuration, RequestLang, user.PhoneNumberWithCode, code);
            }

            await _appDbContext.SaveChangesAsync();
            var resendType = model.ResendPhone ? VerificationType.Phone : VerificationType.Email;
            return Ok(CryptoUtility.Encrypt(new { success = true, resendAfterSeconds = await _verificationUtility.ResendAfterSecondsAsync(user.Id, resendType) }));
        }

        // ---------------------------------------------------------------- password reset
        // The account the reset is for: by email (contains "@") or by phone number.
        private async Task<ApplicationUser> FindResetUserAsync(string identifier, string legacyEmail)
        {
            var id = string.IsNullOrWhiteSpace(identifier) ? legacyEmail : identifier;
            if (string.IsNullOrWhiteSpace(id)) { return null; }
            var user = await FindUserByIdentifierAsync(id.Trim(), id.Contains('@'));
            return user == null || user.IsDeleted || user.IsDisabled ? null : user;
        }

        // Phone-only sign-ups get a placeholder address — never mail it.
        private static bool HasRealEmail(ApplicationUser u) =>
            !string.IsNullOrWhiteSpace(u.Email) && u.Email.Contains('@')
            && !u.Email.EndsWith(".local", StringComparison.OrdinalIgnoreCase) && !u.Email.EndsWith(".test", StringComparison.OrdinalIgnoreCase);

        private static bool HasPhone(ApplicationUser u) =>
            !string.IsNullOrWhiteSpace(u.PhoneNumberWithCode) || !string.IsNullOrWhiteSpace(u.PhoneNumberE164);

        // Which channels the code goes to, from the setting (+ the user's choice). When the wanted
        // channel is missing on the account the other one is used, so a reset is always possible.
        private static (bool email, bool phone) ResolveResetChannels(PasswordResetMode mode, string choice, ApplicationUser u)
        {
            bool canEmail = HasRealEmail(u), canPhone = HasPhone(u);
            bool wantEmail, wantPhone;
            switch (mode)
            {
                case PasswordResetMode.Phone: wantEmail = false; wantPhone = true; break;
                case PasswordResetMode.UserChoice:
                    wantPhone = string.Equals(choice, "Phone", StringComparison.OrdinalIgnoreCase);
                    wantEmail = !wantPhone;
                    break;
                default: wantEmail = true; wantPhone = false; break;
            }
            bool email = wantEmail && canEmail, phone = wantPhone && canPhone;
            if (!email && !phone)
            {
                // fallback to whatever the account has
                email = canEmail;
                phone = !canEmail && canPhone;
            }
            return (email, phone);
        }

        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("forgot-password")]
        [AllowAnonymous]
        public async Task<IActionResult> ForgotPassword([FromBody] AppObject payload)
        {
            var model = CryptoUtility.Decrypt<ForgotPasswordRequest>(payload.Data1);
            if (string.IsNullOrWhiteSpace(model.Identifier) && string.IsNullOrWhiteSpace(model.Email)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "EMAIL_OR_PHONE_REQUIRED") }); }

            // Generic answer whether or not the account exists (no account probing).
            var generic = CryptoUtility.Encrypt(new { success = true, resendAfterSeconds = VerificationUtility.ResendCooldownSeconds });
            var user = await FindResetUserAsync(model.Identifier, model.Email);
            if (user == null) { return Ok(generic); }

            var setting = await _appDbContext.Settings.Where(s => !s.IsDeleted && !s.IsDisabled).OrderBy(s => s.DateCreated).FirstOrDefaultAsync();
            // User's choice = what they typed: an email → email code, a phone number → phone code.
            var typed = model.Identifier ?? model.Email ?? "";
            var choice = string.IsNullOrWhiteSpace(model.Channel) ? (typed.Contains('@') ? "Email" : "Phone") : model.Channel;
            var (byEmail, byPhone) = ResolveResetChannels(setting?.PasswordResetMode ?? PasswordResetMode.Email, choice, user);
            if (!byEmail && !byPhone) { return Ok(generic); }

            // Rate limit
            var rateLimit = await _verificationUtility.CheckRateLimitAsync(user.Id, VerificationType.PasswordReset);
            if (rateLimit.IsBlocked) { return RateLimitedResult(rateLimit); }

            // Invalidate old reset codes; one code, sent to every chosen channel.
            var oldCodes = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.PasswordReset && !x.IsUsed).ToListAsync();
            foreach (var c in oldCodes) { c.IsUsed = true; }
            var code = await _verificationUtility.CreateVerificationCodeAsync(user.Id, VerificationType.PasswordReset);

            var appName = _configuration["SettingName"] ?? "Hyve App";
            if (byEmail)
            {
                var html = EmailTemplateHelper.BuildPasswordResetEmail(RequestLang, user.FullName, code, appName);
                var subject = LocalizationUtility.T(RequestLang, "EMAIL_RESET_SUBJECT", new() { { "app", appName } });
                await _emailUtility.SendAsync(user.Email, subject, html);
            }
            if (byPhone)
            {
                var phone = string.IsNullOrWhiteSpace(user.PhoneNumberWithCode) ? user.PhoneNumberE164 : user.PhoneNumberWithCode;
                var sent = await PhoneMessageUtility.SendVerificationCodeAsync(_configuration, RequestLang, phone, code, "PHONE_RESET_CODE");
                // Phone sender not configured / failed → e-mail the same code if possible.
                if (!sent && !byEmail && HasRealEmail(user))
                {
                    var html = EmailTemplateHelper.BuildPasswordResetEmail(RequestLang, user.FullName, code, appName);
                    var subject = LocalizationUtility.T(RequestLang, "EMAIL_RESET_SUBJECT", new() { { "app", appName } });
                    await _emailUtility.SendAsync(user.Email, subject, html);
                }
            }

            // Within 24 h of an e-mail / phone change the code ALSO goes to the OLD contact — if an
            // attacker changed it, the real owner can still reset the password.
            try
            {
                var since = DateTime.UtcNow.AddHours(-ContactChanges.CooldownHours);
                var recent = await _appDbContext.ContactChangeRequests.AsNoTracking()
                    .Where(r => r.UserId == user.Id && r.Status == "Applied" && (r.Kind == "Email" || r.Kind == "Phone") && r.AppliedUtc >= since)
                    .OrderByDescending(r => r.AppliedUtc).FirstOrDefaultAsync();
                if (recent?.Kind == "Email" && ContactChanges.IsRealEmail(recent.OldEmail) && !string.Equals(recent.OldEmail, user.Email, StringComparison.OrdinalIgnoreCase))
                {
                    var html = EmailTemplateHelper.BuildPasswordResetEmail(RequestLang, user.FullName, code, appName);
                    var subject = LocalizationUtility.T(RequestLang, "EMAIL_RESET_SUBJECT", new() { { "app", appName } });
                    await _emailUtility.SendAsync(recent.OldEmail, subject, html);
                }
                else if (recent?.Kind == "Phone")
                {
                    var oldPhone = string.IsNullOrWhiteSpace(recent.OldPhoneWithCode) ? recent.OldPhoneE164 : recent.OldPhoneWithCode;
                    if (!string.IsNullOrWhiteSpace(oldPhone) && oldPhone != user.PhoneNumberWithCode)
                        await PhoneMessageUtility.SendVerificationCodeAsync(_configuration, RequestLang, oldPhone, code, "PHONE_RESET_CODE");
                }
            }
            catch { /* the normal channels were already used; this extra copy must never fail the reset */ }

            await _appDbContext.SaveChangesAsync();
            return Ok(CryptoUtility.Encrypt(new { success = true, resendAfterSeconds = await _verificationUtility.ResendAfterSecondsAsync(user.Id, VerificationType.PasswordReset) }));
        }

        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("verify-reset-code")]
        [AllowAnonymous]
        public async Task<IActionResult> VerifyResetCode([FromBody] AppObject payload)
        {
            var model = CryptoUtility.Decrypt<VerifyResetCodeRequest>(payload.Data1);
            if (string.IsNullOrWhiteSpace(model.Code)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_OR_EXPIRED_VERIFICATION_CODE") }); }

            var user = await FindResetUserAsync(model.Identifier, model.Email);
            if (user == null) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_OR_EXPIRED_VERIFICATION_CODE") }); }

            var code = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.PasswordReset && x.Code == model.Code && !x.IsUsed && x.ExpireAt > DateTime.UtcNow).FirstOrDefaultAsync();
            if (code == null)
            {
                var cancelled = await _protection.RegisterWrongCodeAsync(user.Id, VerificationType.PasswordReset);
                return BadRequest(new { message = LocalizationUtility.T(RequestLang, cancelled ? "CODE_TOO_MANY_ATTEMPTS" : "INVALID_OR_EXPIRED_VERIFICATION_CODE"), code = cancelled ? "CODE_CANCELLED" : "INVALID_CODE" });
            }
            return Ok(CryptoUtility.Encrypt(new { valid = true }));
        }

        [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(HyveReactApp.Utilities.SecurityDefaults.AuthPolicy)]
        [HttpPost("reset-password")]
        [AllowAnonymous]
        public async Task<IActionResult> ResetPassword([FromBody] AppObject payload)
        {
            var model = CryptoUtility.Decrypt<ResetPasswordRequest>(payload.Data1);
            if (string.IsNullOrWhiteSpace(model.NewPassword)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PASSWORD_REQUIRED") }); }

            // Password policy
            var passwordRegex = new Regex(@"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$");
            if (!passwordRegex.IsMatch(model.NewPassword)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PASSWORD_POLICY_NOT_MET") }); }

            var user = await FindResetUserAsync(model.Identifier, model.Email);
            if (user == null) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "USER_NOT_FOUND") }); }

            var code = await _appDbContext.VerificationCodes.Where(x => x.UserId == user.Id && x.Type == VerificationType.PasswordReset && x.Code == model.Code && !x.IsUsed && x.ExpireAt > DateTime.UtcNow).OrderByDescending(x => x.DateCreated).FirstOrDefaultAsync();
            if (code == null)
            {
                var cancelled = await _protection.RegisterWrongCodeAsync(user.Id, VerificationType.PasswordReset);
                return BadRequest(new { message = LocalizationUtility.T(RequestLang, cancelled ? "CODE_TOO_MANY_ATTEMPTS" : "INVALID_OR_EXPIRED_VERIFICATION_CODE"), code = cancelled ? "CODE_CANCELLED" : "INVALID_CODE" });
            }
            code.IsUsed = true;

            await _userManager.RemovePasswordAsync(user);
            var result = await _userManager.AddPasswordAsync(user, model.NewPassword);
            if (!result.Succeeded) { return IdentityFailed(result); }
            // A successful reset proves ownership → lift any lock.
            await _protection.ResetAsync(user);
            await _appDbContext.SaveChangesAsync();
            await PasswordChanges.CancelForUserAsync(_appDbContext, user.Id, false);
            await Sessions.RevokeUserAsync(_appDbContext, user.Id, SessionRules.ReasonPasswordReset);
            return Ok(CryptoUtility.Encrypt(new { success = true }));
        }

        protected async Task<Guid?> GetLangId()
        {
            string langCode = RequestLang;
            var lang = await _appDbContext.Languages.Where(l => l.Code.ToLower() == langCode).FirstOrDefaultAsync();
            return lang?.Id;
        }

        protected string RequestLang => HttpContext.Request.Headers["Accept-Language"].ToString()?.ToLower() ?? "en";

        protected async Task<object> BuildTranslatedCountry(Guid? langId)
        {
            // --- Load countries ids ---
            var countryIds = await _appDbContext.Countries.Where(c => !c.IsDeleted && !c.IsDisabled).Select(c => c.Id).ToListAsync();

            // --- Load translations for Country.Name ---
            var countryTranslations = await _appDbContext.EntityValues.Include(v => v.EntityPropertyDefinition).Where(v => countryIds.Contains(v.EntityId) && v.EntityPropertyDefinition.PropertyName == "Name").ToListAsync();
            var groupedTranslations = countryTranslations.GroupBy(v => v.EntityId).ToDictionary(g => g.Key, g => g.ToDictionary(x => x.LanguageId, x => x.Value));

            // --- Load countries with translated name ---
            var countries = await _appDbContext.Countries.Where(c => !c.IsDeleted && !c.IsDisabled)
                .Select(c => new
                {
                    id = c.Id,
                    name =
                        groupedTranslations.ContainsKey(c.Id) && langId.HasValue &&
                        groupedTranslations[c.Id].ContainsKey(langId.Value)
                            ? groupedTranslations[c.Id][langId.Value]
                            : c.Name,

                    languages = c.CountrySettings.Where(cs => !cs.IsDeleted && !cs.IsDisabled).SelectMany(cs => cs.CountryLanguages).Where(cl => !cl.IsDeleted && !cl.IsDisabled).GroupBy(cl => cl.LanguageId)
                        .Select(g => new
                        {
                            id = g.First().Language.Id,
                            name = g.First().Language.Name,
                            isDefault = g.First().IsDefault
                        }).ToList()
                }).ToListAsync();
            return countries;
        }

    }
}
