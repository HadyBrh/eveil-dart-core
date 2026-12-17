using Microsoft.AspNetCore.Mvc;

namespace HyveReactApp.Controllers.Mobile
{
    public partial class MobileController : BaseController
    {
        static SemaphoreSlim GetLoggedInUserLock = new SemaphoreSlim(1, 1);
        [HttpGet("GetLoggedInUser")]
        public async Task<IActionResult> GetLoggedInUser()
        {
            await GetLoggedInUserLock.WaitAsync();
            try
            {
                var user = await GetLoggedInUserAsync();
                if (user == null) return Unauthorized();

                var roles = await _userManager.GetRolesAsync(user);

                var result = new
                {
                    user.Id,
                    user.UserName,
                    user.Email,
                    user.FullName,
                    user.PhoneNumber,
                    user.PhoneNumberCode,
                    user.CountryCode,
                    user.PhoneNumberWithCode,
                    user.FirstName,
                    user.LastName,
                    user.DateOfBirth,
                    user.EmailConfirmed,
                    user.PhoneNumberConfirmed,
                    user.DateCreated,
                    user.DateUpdated,
                    Roles = roles,
                };

                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetLoggedInUserLock.Release();
            }
        }
    }
}
