using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Modules;
using HyveReactApp.Utilities;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers.Custom
{
    // Self-service account surface for the LOGGED-IN user: profile, account overview and
    // their own addresses. Everything is scoped to UserId server-side — a user can only ever
    // see their own data, so these endpoints are safe for the Customer role.
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MyAccountController : BaseController
    {
        public MyAccountController(IServiceProvider provider) : base(provider)
        {
        }

        // ---------------------------------------------------------------- my profile
        public class ProfileModel
        {
            public string FirstName { get; set; }
            public string LastName { get; set; }
            // "yyyy-MM-dd"; empty = unchanged
            public DateTime? DateOfBirth { get; set; }
        }

        // The signed-in user edits their own name and date of birth. (E-mail and phone change
        // through ContactChange, with codes; roles only through Users.)
        [HttpPost("UpdateProfile")]
        public async Task<IActionResult> UpdateProfile([FromBody] ProfileModel m)
        {
            if (UserId == null) { return Unauthorized(); }
            var lang = HttpContext.Request.Headers["Accept-Language"].ToString()?.ToLower() ?? "en";
            var first = (m?.FirstName ?? "").Trim();
            var last = (m?.LastName ?? "").Trim();
            if (first.Length == 0 || first.Length > 50) return BadRequest(new { message = LocalizationUtility.T(lang, "PROFILE_FIRST_NAME_INVALID") });
            if (last.Length == 0 || last.Length > 50) return BadRequest(new { message = LocalizationUtility.T(lang, "PROFILE_LAST_NAME_INVALID") });
            // names: letters (any language), spaces, apostrophes, dots and hyphens only
            var nameOk = new System.Text.RegularExpressions.Regex(@"^[\p{L}\p{M}][\p{L}\p{M}\s'.\-]*$");
            if (!nameOk.IsMatch(first) || !nameOk.IsMatch(last)) return BadRequest(new { message = LocalizationUtility.T(lang, "PROFILE_NAME_CHARS") });
            if (m.DateOfBirth is DateTime dob)
            {
                var today = DateTimeUtility.SiteToday();
                if (dob.Date > today.AddYears(-13) || dob.Date < today.AddYears(-120))
                    return BadRequest(new { message = LocalizationUtility.T(lang, "PROFILE_DOB_INVALID") });
            }

            var users = HttpContext.RequestServices.GetRequiredService<Microsoft.AspNetCore.Identity.UserManager<HyveReactApp.Models.ApplicationUser>>();
            var user = await users.FindByIdAsync(UserId.Value.ToString());
            if (user == null || user.IsDeleted || user.IsDisabled) return Unauthorized();
            user.FirstName = first;
            user.LastName = last;
            user.FullName = $"{first} {last}";
            if (m.DateOfBirth is DateTime d) user.DateOfBirth = d.Date;
            user.DateUpdated = DateTime.UtcNow;
            var res = await users.UpdateAsync(user);
            if (!res.Succeeded) return BadRequest(new { message = LocalizationUtility.T(lang, "SOMETHING_WENT_WRONG") });
            return Ok(new { user.FirstName, user.LastName, user.FullName, DateOfBirth = user.DateOfBirth.ToString("yyyy-MM-dd") });
        }

        // One round-trip for the signed-in user's home page: saved addresses, active sign-ins
        // and the most recent successful sign-ins.
        [HttpGet("Overview")]
        public async Task<IActionResult> Overview()
        {
            try
            {
                if (UserId == null) { return Unauthorized(); }
                var userId = UserId.Value;

                var addressCount = await _appDbContext.ItemAddresses
                    .CountAsync(a => a.ItemId == userId && !a.IsDeleted && !a.IsDisabled);

                var activeSessions = await _appDbContext.UserSessions
                    .CountAsync(s => s.UserId == userId && s.RevokedUtc == null && s.AbsoluteExpiresUtc > DateTime.UtcNow);

                var recentLogins = await _appDbContext.LoginAudits
                    .Where(l => l.UserId == userId)
                    .OrderByDescending(l => l.DateCreated)
                    .Take(5)
                    .ToListAsync();

                return Ok(new
                {
                    stats = new { addressCount, activeSessions },
                    recentLogins = recentLogins.Select(l => new
                    {
                        l.Id,
                        Result = l.Result.ToString(),
                        IpAddress = l.IPAddress,
                        l.Browser,
                        l.OS,
                        DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(l.DateCreated, "yyyy-MM-dd hh:mm tt"),
                    }),
                });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }

        // The logged-in user's own saved delivery addresses (for the order-request address picker).
        [HttpPost("GetMyAddresses")]
        public async Task<IActionResult> GetMyAddresses()
        {
            try
            {
                if (UserId == null) { return Unauthorized(); }
                var userId = UserId.Value;

                var addresses = await _appDbContext.ItemAddresses
                    .Include(a => a.Country)
                    .Include(a => a.State)
                    .Include(a => a.City)
                    .Include(a => a.Area)
                    .Where(a => a.ItemId == userId && !a.IsDeleted && !a.IsDisabled)
                    .OrderByDescending(a => a.IsDefault)
                    .ThenByDescending(a => a.DateCreated)
                    .ToListAsync();

                var output = new ItemAddressObjectOutput();
                return Ok(output.Web(addresses));
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }

        // Add a delivery address to the logged-in user's own account. Ownership is forced
        // server-side (ItemId = UserId) — a client-supplied ItemId is always ignored.
        [HttpPost("AddMyAddress")]
        public async Task<IActionResult> AddMyAddress([FromBody] ItemAddress model)
        {
            try
            {
                if (UserId == null) { return Unauthorized(); }
                if (model == null) { return BadRequest(new { message = "Address is required." }); }
                if (string.IsNullOrWhiteSpace(model.AddressTitle)) { return BadRequest(new { message = "Address title is required." }); }

                // Never trust a client-supplied owner — a customer can only add to their own account.
                model.ItemId = UserId.Value;

                // Only one default address per user.
                if (model.IsDefault)
                {
                    var others = await _appDbContext.ItemAddresses
                        .Where(a => a.ItemId == model.ItemId && a.IsDefault && !a.IsDeleted)
                        .ToListAsync();
                    foreach (var other in others) { other.IsDefault = false; }
                }

                // The first address is the default one (orders pick it automatically).
                if (!model.IsDefault && !await _appDbContext.ItemAddresses.AnyAsync(a => a.ItemId == model.ItemId && !a.IsDeleted))
                    model.IsDefault = true;

                model.Initialize();
                model.Index = (await _repository.CountAsync<ItemAddress>(null)) + 1;
                _appDbContext.ItemAddresses.Add(model);
                await _appDbContext.SaveChangesAsync();

                return Ok(new { id = model.Id });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }

        // The logged-in user's own address, or null (never someone else's).
        private Task<ItemAddress> MyAddressAsync(Guid? id) =>
            id == null || id == Guid.Empty || UserId == null
                ? Task.FromResult<ItemAddress>(null)
                : _appDbContext.ItemAddresses.FirstOrDefaultAsync(a => a.Id == id && a.ItemId == UserId.Value && !a.IsDeleted);

        private async Task ClearOtherDefaultsAsync(Guid keepId)
        {
            var others = await _appDbContext.ItemAddresses
                .Where(a => a.ItemId == UserId.Value && a.Id != keepId && a.IsDefault && !a.IsDeleted)
                .ToListAsync();
            foreach (var other in others) { other.IsDefault = false; }
        }

        // Edit one of the logged-in user's own addresses (My addresses page).
        [HttpPost("UpdateMyAddress")]
        public async Task<IActionResult> UpdateMyAddress([FromBody] ItemAddress model)
        {
            try
            {
                if (UserId == null) { return Unauthorized(); }
                if (model == null) { return BadRequest(new { message = "Address is required." }); }
                if (string.IsNullOrWhiteSpace(model.AddressTitle)) { return BadRequest(new { message = "Address title is required." }); }

                var address = await MyAddressAsync(model.Id);
                if (address == null) { return NotFound(new { message = "Address not found." }); }

                // Only the address details come from the client — never the owner or the deleted / disabled flags.
                model.IsDeleted = false;
                model.IsDisabled = address.IsDisabled;
                // The default address can't be "un-defaulted" by itself (pick another one as default instead).
                if (address.IsDefault) model.IsDefault = true;
                address.Update(model);
                if (address.IsDefault) await ClearOtherDefaultsAsync(address.Id);

                await _appDbContext.SaveChangesAsync();
                return Ok(new { id = address.Id });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }

        // Make one of the logged-in user's own addresses the default.
        [HttpPost("SetDefaultAddress")]
        public async Task<IActionResult> SetDefaultAddress([FromBody] IdModel model)
        {
            try
            {
                if (UserId == null) { return Unauthorized(); }
                var address = await MyAddressAsync(model?.id);
                if (address == null) { return NotFound(new { message = "Address not found." }); }

                address.IsDefault = true;
                address.DateUpdated = DateTime.UtcNow;
                await ClearOtherDefaultsAsync(address.Id);
                await _appDbContext.SaveChangesAsync();
                return Ok(new { id = address.Id });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }

        // Remove one of the logged-in user's own addresses. Soft delete (kept for the records).
        [HttpPost("DeleteMyAddress")]
        public async Task<IActionResult> DeleteMyAddress([FromBody] IdModel model)
        {
            try
            {
                if (UserId == null) { return Unauthorized(); }
                var address = await MyAddressAsync(model?.id);
                if (address == null) { return NotFound(new { message = "Address not found." }); }

                var wasDefault = address.IsDefault;
                address.IsDeleted = true;
                address.IsDefault = false;
                address.DateUpdated = DateTime.UtcNow;

                // The default was removed → the newest remaining address becomes the default.
                if (wasDefault)
                {
                    var next = await _appDbContext.ItemAddresses
                        .Where(a => a.ItemId == UserId.Value && a.Id != address.Id && !a.IsDeleted && !a.IsDisabled)
                        .OrderByDescending(a => a.DateCreated)
                        .FirstOrDefaultAsync();
                    if (next != null) next.IsDefault = true;
                }

                await _appDbContext.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }
    }
}
