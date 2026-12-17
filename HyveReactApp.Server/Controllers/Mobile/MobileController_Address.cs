using HyveReactApp.Modules;
using Microsoft.AspNetCore.Mvc;

namespace HyveReactApp.Controllers.Mobile
{
    public partial class MobileController : BaseController
    {
        static SemaphoreSlim GetAddressesLock = new SemaphoreSlim(1, 1);
        [HttpGet("GetAddresses")]
        public async Task<IActionResult> GetAddresses()
        {
            await GetAddressesLock.WaitAsync();
            try
            {
                if (UserId == null) { return Unauthorized(); }
                var addresses = (await _repository.FindManyAsync<ItemAddress>(u => u.ItemId == UserId && !u.IsDeleted && !u.IsDisabled)).OrderByDescending(u => u.IsDefault).ThenByDescending(u => u.DateCreated).ToList();
                var output = new ItemAddressObjectOutput { CurrentLangId = await GetLangId() };
                var result = output.Mobile(addresses);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetAddressesLock.Release();
            }
        }
    }
}
