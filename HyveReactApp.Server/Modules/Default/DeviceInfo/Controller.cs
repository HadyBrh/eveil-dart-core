using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class DeviceInfoController : AbstractController<DeviceInfo>
    {
        public DeviceInfoController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] DeviceInfo model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] DeviceInfo model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<DeviceInfo> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                return Ok(new
                {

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
        public override async Task<IActionResult> Delete([FromBody] DeviceInfo model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] DeviceInfo model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] DeviceInfo model) => await base.EnableDisable(model);



        static SemaphoreSlim LastLoginLock = new SemaphoreSlim(1, 1);
        [HttpPost("LastLogin")]
        [AllowAnonymous]
        public async Task<IActionResult> LastLogin([FromBody] AppObject payload)
        {
            await LastLoginLock.WaitAsync();
            try
            {
                var model = CryptoUtility.Decrypt<DeviceInfo>(payload.Data1);
                if (model == null || string.IsNullOrEmpty(model.DeviceId)) { return BadRequest("Invalid device data."); }
                if (model.UserId == null || model.UserId == Guid.Empty) { return Unauthorized(); }
                var existingDevice = _appDbContext.Set<DeviceInfo>().FirstOrDefault(x => x.DeviceId == model.DeviceId && x.UserId == model.UserId);

                if (existingDevice != null)
                {
                    existingDevice.Update(model);
                    return await base.Update(existingDevice);
                }
                else
                {
                    return await base.Add(model);
                }
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                LastLoginLock.Release();
            }
        }
    }
}
