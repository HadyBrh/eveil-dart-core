using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HyveReactApp.Controllers.Mobile
{
    public partial class MobileController : BaseController
    {
        static SemaphoreSlim GetSettingsLock = new SemaphoreSlim(1, 1);
        [HttpGet("GetSettings")]
        [AllowAnonymous]
        public async Task<IActionResult> GetSettings()
        {
            await GetSettingsLock.WaitAsync();
            try
            {
                var CurrentLangId = await GetLangId();

                var settings = await _repository.FindAsync<Setting>(u => !u.IsDeleted && !u.IsDisabled);
                if (settings == null) { return BadRequest(LocalizationUtility.T(RequestLang, "SETTING_NOT_FOUND")); }

                var languages = (await _repository.FindManyAsync<Language>(u => !u.IsDeleted && !u.IsDisabled)).Select(u => new { u.Id, u.Name, u.Code });
                
                var countries = (await _repository.FindManyAsync<Country>(u => !u.IsDeleted && !u.IsDisabled)).Select(u => new KeyValueObject(u.GetId(), TranslationUtility.GetTranslatedValue(u.Translations, nameof(Country.Name), CurrentLangId, u.Name))
                {
                    Data = new
                    {
                        u.ZipcodeFormat,
                    }
                }).ToList();

                SettingObjectOutput output = new SettingObjectOutput();

                return Ok(new {
                    Settings = output.Mobile(settings),
                    Languages = languages,
                    Countries = countries,
                });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetSettingsLock.Release();
            }
        }
    }
}
