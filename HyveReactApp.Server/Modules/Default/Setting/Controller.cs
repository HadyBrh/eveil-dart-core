using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class SettingController : AbstractController<Setting>
    {
        public SettingController(IServiceProvider provider) : base(provider)
        {
        }

        // Minimal, public (unauthenticated) settings the login page needs before sign-in —
        // e.g. whether to offer a Sign Up button. Never expose sensitive settings here.
        [HttpGet("Public")]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublic()
        {
            var setting = await _appDbContext.Settings.FirstOrDefaultAsync(s => !s.IsDeleted);
            return Ok(new
            {
                ShowDashboardSignup = setting?.ShowDashboardSignup ?? false,
                Name = setting?.Name,
                Logo = setting?.Logo,
                // Which login methods the login page should render. Default to email+password
                // (matches the entity default) when there is no settings row yet.
                AllowEmailPasswordLogin = setting?.AllowEmailPasswordLogin ?? true,
                AllowPhonePasswordLogin = setting?.AllowPhonePasswordLogin ?? false,
                AllowEmailOtpLogin = setting?.AllowEmailOtpLogin ?? false,
                AllowPhoneOtpLogin = setting?.AllowPhoneOtpLogin ?? false,
                // Forgot-password: where the code goes (the window adapts its fields to it).
                // Site time zone (IANA) — the dashboard shows every date / "x minutes ago" in it.
                TimeZone = Helpers.SiteSettingCache.GetTimeZoneId(),
                // Support contacts (Settings → General) — shown on "can't access your account" screens.
                SupportEmail = setting?.Email,
                SupportPhone = setting?.PhoneNumberWithCode,
                // Phone fields offer only these countries (first = default); one country = selector locked.
                PhoneCountries = Helpers.PhonePolicy.Parse(setting?.PhoneCountries),
                PasswordResetMode = (setting != null && Enum.IsDefined(setting.PasswordResetMode) ? setting.PasswordResetMode : Enums.PasswordResetMode.Email).ToString(),
            });
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromForm] Setting model)
        {
            await AddLock.WaitAsync();
            try
            {
                if (string.IsNullOrWhiteSpace(model.Name))
                {
                    var template = LocalizationUtility.T(RequestLang, "NAME_REQUIRED");
                    return BadRequest(new { message = template });
                }

                model.Initialize();
                if (model.Image != null && model.Image.Length > 0)
                {
                    var uploadsDir = Path.Combine(_env.WebRootPath, "uploads");
                    if (!Directory.Exists(uploadsDir)) { Directory.CreateDirectory(uploadsDir); }
                    var uniqueFileName = HyveReactApp.Utilities.UploadSafety.ImageFileName(model.Image);
                    var filePath = Path.Combine(uploadsDir, uniqueFileName);
                    using (var stream = new FileStream(filePath, FileMode.Create)) { await model.Image.CopyToAsync(stream); }
                    model.Logo = $"/uploads/{uniqueFileName}";
                }

                _appDbContext.Settings.Add(model);
                await _appDbContext.SaveChangesAsync();
                SiteSettingCache.Clear();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            finally
            {
                AddLock.Release();
            }
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromForm] Setting model)
        {
            await UpdateLock.WaitAsync();
            try
            {
                var item = await _appDbContext.Settings.FirstOrDefaultAsync(u => u.Id == model.Id);
                if (item == null)
                {
                    var template = LocalizationUtility.T(RequestLang, "SETTING_NOT_FOUND");
                    return BadRequest(new { message = template });
                }

                if (model.Image != null && model.Image.Length > 0)
                {
                    var uploadsDir = Path.Combine(_env.WebRootPath, "uploads");
                    if (!Directory.Exists(uploadsDir)) { Directory.CreateDirectory(uploadsDir); }
                    var uniqueFileName = HyveReactApp.Utilities.UploadSafety.ImageFileName(model.Image);
                    var filePath = Path.Combine(uploadsDir, uniqueFileName);
                    using (var stream = new FileStream(filePath, FileMode.Create)) { await model.Image.CopyToAsync(stream); }
                    model.Logo = $"/uploads/{uniqueFileName}";
                }
                else
                {
                    // No new logo picked → keep the current one (the form never sends the stored path,
                    // so without this every save of another field wiped the logo).
                    model.Logo = item.Logo;
                }

                // the shop's own number must fit the (new) list too
                var phoneList = string.IsNullOrWhiteSpace(model.PhoneCountries) ? Helpers.PhonePolicy.Parse(item.PhoneCountries) : Helpers.PhonePolicy.Parse(model.PhoneCountries);
                if (!await Helpers.PhonePolicy.IsAllowedChangeAsync(_appDbContext, model.PhoneNumberWithCode, item.PhoneNumberWithCode, phoneList))
                {
                    // shown under the phone field (and as the message)
                    var errors = new Helpers.FieldErrors();
                    errors.Add("phoneNumber", LocalizationUtility.T(RequestLang, "PHONE_COUNTRY_NOT_ALLOWED"));
                    return BadRequest(errors.ToResponse(LocalizationUtility.T(RequestLang, "FIX_HIGHLIGHTED_FIELDS")));
                }
                item.Update(model);
                await _appDbContext.SaveChangesAsync();
                SiteSettingCache.Clear();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            finally
            {
                UpdateLock.Release();
            }
        }

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Setting> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                var Currencies = await _appDbContext.Currencies.Where(u => !u.IsDeleted && !u.IsDisabled).Select(u => new { id = u.Id, name = $"{u.Name} - {u.Code}" }).ToListAsync();
                var TimeZones = await _appDbContext.TimeZones.Where(u => !u.IsDeleted && !u.IsDisabled).Select(u => new { id = u.Id, name = $"{u.Name} - {u.Cities}" }).ToListAsync();
                return Ok(new
                {
                    Currencies,
                    TimeZones,
                    // Options for the Two-Factor Login dropdown ({ id = enum key, name = description }).
                    TwoFactorModes = Enums.TwoFactorMode.Off.EnumToKeyValueObject(),
                    PasswordResetModes = Enums.PasswordResetMode.Email.EnumToKeyValueObject(),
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

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Delete")]
        public override async Task<IActionResult> Delete([FromBody] Setting model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] Setting model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] Setting model) => await base.EnableDisable(model);
    }
}
