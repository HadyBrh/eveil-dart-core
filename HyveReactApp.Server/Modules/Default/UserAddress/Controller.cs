using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class ItemAddressController : AbstractController<ItemAddress>
    {
        public ItemAddressController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] ItemAddress model)
        {
            await AddLock.WaitAsync();
            try
            {
                var validationResult = await ValidateItemAddressAsync(model);
                if (validationResult != null) { return validationResult; }
                if (!await HyveReactApp.Helpers.PhonePolicy.IsAllowedAsync(_appDbContext, model.PhoneNumberWithCode)
                    || !await HyveReactApp.Helpers.PhonePolicy.IsAllowedAsync(_appDbContext, model.AlternatePhoneNumberWithCode))
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PHONE_COUNTRY_NOT_ALLOWED"), code = "PHONE_COUNTRY_NOT_ALLOWED" });
                model.Initialize();
                model.Index = (await _repository.CountAsync<ItemAddress>(null)) + 1;
                _appDbContext.Add(model);
                await _appDbContext.SaveChangesAsync();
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

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] ItemAddress model)
        {
            await UpdateLock.WaitAsync();
            try
            {
                var item = await _appDbContext.ItemAddresses.FirstOrDefaultAsync(u => u.Id == model.Id);
                if (item == null) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "ADDRESS_NOT_FOUND") }); }
                var validationResult = await ValidateItemAddressAsync(model);
                if (validationResult != null) { return validationResult; }
                if (!await HyveReactApp.Helpers.PhonePolicy.IsAllowedChangeAsync(_appDbContext, model.PhoneNumberWithCode, item.PhoneNumberWithCode)
                    || !await HyveReactApp.Helpers.PhonePolicy.IsAllowedChangeAsync(_appDbContext, model.AlternatePhoneNumberWithCode, item.AlternatePhoneNumberWithCode))
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "PHONE_COUNTRY_NOT_ALLOWED"), code = "PHONE_COUNTRY_NOT_ALLOWED" });
                item.Update(model);
                await _appDbContext.SaveChangesAsync();
                return Ok();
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

        //[HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<ItemAddress> paging) => await base.GetPaged(paging);

        // Reference data only (form-requirement settings + public country list). Any authenticated
        // user needs it to render the address form when adding their own delivery address.
        [HttpGet("GetFormData")]
        [Authorize]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                var Settings = await _appDbContext.Settings.FirstOrDefaultAsync();
                var Countries = await _appDbContext.Countries.Where(u => !u.IsDeleted && !u.IsDisabled).Select(u => new
                {
                    id = u.Id,
                    name = u.Name,
                    postalCodeFormat = u.ZipcodeFormat,
                }).ToListAsync();

                SettingObjectOutput settingObjectOutput = new SettingObjectOutput();

                return Ok(new
                {
                    Countries,
                    Settings = settingObjectOutput.Web(Settings),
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
        public override async Task<IActionResult> Delete([FromBody] ItemAddress model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] ItemAddress model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] ItemAddress model) => await base.EnableDisable(model);

        static SemaphoreSlim GetStatesLock = new SemaphoreSlim(1, 1);
        // Public geography cascade — any authenticated user needs it for the address form.
        [Authorize]
        [HttpPost("GetStates")]
        public async Task<IActionResult> GetStates([FromBody] IdModel model)
        {
            await GetStatesLock.WaitAsync();
            try
            {
                if (model == null || model.id == null || model.id == Guid.Empty) { return BadRequest(new { message = "Select Country" }); }
                var items = await _appDbContext.States.Where(u => u.CountryId == model.id && !u.IsDeleted && !u.IsDisabled).Select(u => new
                {
                    id = u.Id,
                    name = u.Name,
                }).ToListAsync();

                return Ok(items);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetStatesLock.Release();
            }
        }

        static SemaphoreSlim GetCitiesLock = new SemaphoreSlim(1, 1);
        // Public geography cascade — any authenticated user needs it for the address form.
        [Authorize]
        [HttpPost("GetCities")]
        public async Task<IActionResult> GetCities([FromBody] IdModel model)
        {
            await GetCitiesLock.WaitAsync();
            try
            {
                if (model == null || model.id == null || model.id == Guid.Empty) { return BadRequest(new { message = "Select State" }); }
                var items = await _appDbContext.Cities.Where(u => u.StateId == model.id && !u.IsDeleted && !u.IsDisabled).Select(u => new
                {
                    id = u.Id,
                    name = u.Name,
                }).ToListAsync();

                return Ok(items);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetCitiesLock.Release();
            }
        }

        static SemaphoreSlim GetAreasLock = new SemaphoreSlim(1, 1);
        // Public geography cascade — any authenticated user needs it for the address form.
        [Authorize]
        [HttpPost("GetAreas")]
        public async Task<IActionResult> GetAreas([FromBody] IdModel model)
        {
            await GetAreasLock.WaitAsync();
            try
            {
                if (model == null || model.id == null || model.id == Guid.Empty) { return BadRequest(new { message = "Select Area" }); }
                var items = await _appDbContext.Areas.Where(u => u.CityId == model.id && !u.IsDeleted && !u.IsDisabled).Select(u => new
                {
                    id = u.Id,
                    name = u.Name,
                }).ToListAsync();

                return Ok(items);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetAreasLock.Release();
            }
        }

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CustomGetPaged([FromBody] UserAddressPagingModel paging)
        {
            await GetPagedLock.WaitAsync();
            try
            {
                if (paging.id == null || paging.id == Guid.Empty) { return BadRequest(new { message = "Missing userId." }); }
                var user = await LoggedInUserHelper.GetLoggedInUserAsync(User, _userManager, _appDbContext);
                IQueryable<ItemAddress> query = _appDbContext.ItemAddresses.Include(u => u.City).Include(u => u.State).Include(u => u.Country).Include(u => u.Area).Where(u => u.ItemId == paging.id);
                if (user.UserRoles.Any(ur => ur.Role.Name.Contains(Enums.ApplicationRole.Admin.ToString()))) { query = query.Where(u => !u.IsDeleted); }

                if (!string.IsNullOrWhiteSpace(paging.Search)) { query = query.Where(u => u.AddressTitle.ToLower().Contains(paging.Search.ToLower())); }

                var totalItems = await query.CountAsync();
                var items = await query.OrderByDescending(u => u.DateCreated).Skip((paging.PageNumber - 1) * paging.PageSize).Take(paging.PageSize).ToListAsync();

                ItemAddressObjectOutput itemAddressObjectOutput = new ItemAddressObjectOutput();

                var result = new PagingModel<ItemAddress>
                {
                    PageNumber = paging.PageNumber,
                    PageSize = paging.PageSize,
                    TotalCount = totalItems,
                    Items = itemAddressObjectOutput.Web(items),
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

        private async Task<IActionResult?> ValidateItemAddressAsync(ItemAddress model)
        {
            // Load settings once
            var settings = await _appDbContext.Settings.FirstOrDefaultAsync();

            // Helper for required field error
            IActionResult Required(string fieldKey)
            {
                var message = LocalizationUtility.T(
                    RequestLang,
                    "ERR_FIELD_REQUIRED",
                    new Dictionary<string, string>
                    {
                { "field", LocalizationUtility.T(RequestLang, fieldKey) }
                    }
                );

                return BadRequest(new { message });
            }

            Country country = null;
            City city = null;
            State state = null;
            Area area = null;

            // ---- Address title (always required)
            if (string.IsNullOrWhiteSpace(model.AddressTitle))
                return Required("ADDRESS_TITLE");

            // ---- Country
            if (settings.IsCountryRequired)
            {
                if (model.CountryId == null || model.CountryId == Guid.Empty)
                    return Required("COUNTRY");

                country = await _appDbContext.Countries.FindAsync(model.CountryId);
                if (country == null)
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "COUNTRY_NOT_FOUND") });
            }

            // ---- State
            if (settings.IsStateRequired)
            {
                if (model.StateId == null || model.StateId == Guid.Empty)
                    return Required("STATE");

                state = await _appDbContext.States.FindAsync(model.StateId);
                if (state == null)
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "STATE_NOT_FOUND") });
            }

            // ---- City
            if (settings.IsCityRequired)
            {
                if (model.CityId == null || model.CityId == Guid.Empty)
                    return Required("CITY");

                city = await _appDbContext.Cities.FindAsync(model.CityId);
                if (city == null)
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "CITY_NOT_FOUND") });
            }

            // ---- Area
            if (settings.IsAreaRequired)
            {
                if (model.AreaId == null || model.AreaId == Guid.Empty)
                    return Required("AREA");

                area = await _appDbContext.Areas.FindAsync(model.AreaId);
                if (area == null)
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "AREA_NOT_FOUND") });
            }

            // ---- Simple required string fields
            if (settings.IsStreetRequired && string.IsNullOrWhiteSpace(model.Street))
                return Required("STREET");

            if (settings.IsBuildingRequired && string.IsNullOrWhiteSpace(model.Building))
                return Required("BUILDING");

            if (settings.IsFloorRequired && string.IsNullOrWhiteSpace(model.Floor))
                return Required("FLOOR");

            if (settings.IsDoorRequired && string.IsNullOrWhiteSpace(model.Door))
                return Required("DOOR");

            if (settings.IsPostalCodeRequired && string.IsNullOrWhiteSpace(model.PostalCode))
                return Required("POSTAL_CODE");

            if (settings.IsFullNameRequired && string.IsNullOrWhiteSpace(model.FullName))
                return Required("FULL_NAME");

            if (settings.IsPhoneNumberRequired && string.IsNullOrWhiteSpace(model.PhoneNumber))
                return Required("PHONE_NUMBER");

            if (settings.IsAlternateFullNameRequired && string.IsNullOrWhiteSpace(model.AlternateFullName))
                return Required("ALTERNATE_FULL_NAME");

            if (settings.IsAlternatePhoneNumberRequired && string.IsNullOrWhiteSpace(model.AlternatePhoneNumber))
                return Required("ALTERNATE_PHONE_NUMBER");

            // ---- Google address validation
            if (settings.GoogleAddressValidation && country != null && city != null)
            {
                var validAddressResults = await AddressHelper.IsValidAddressAsync(
                    $"{model.Street}, {city.Name}, {country.Name}"
                );

                if (validAddressResults == null || !validAddressResults.Any())
                    return BadRequest(new { message = LocalizationUtility.T(RequestLang, "INVALID_ADDRESS") });
            }

            return null; // ✅ valid
        }

    }
}
