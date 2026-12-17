using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class LanguageController : AbstractController<Language>
    {
        public LanguageController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> Add([FromBody] Language model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> Update([FromBody] Language model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Language> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser")]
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

        [Authorize(Roles = "SuperUser")]
        [HttpPost("Delete")]
        public override async Task<IActionResult> Delete([FromBody] Language model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] Language model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] Language model) => await base.EnableDisable(model);

        protected static SemaphoreSlim EnableAllLock = new(1, 1);
        [Authorize(Roles = "SuperUser")]
        [HttpPost("EnableAll")]
        public async Task<IActionResult> EnableAll()
        {
            await EnableAllLock.WaitAsync();
            try
            {
                var items = await _repository.GetAllAsync<Language>();
                foreach (var item in items)
                {
                    item.IsDisabled = false;
                    item.DateUpdated = DateTime.UtcNow;
                }
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                EnableAllLock.Release();
            }
        }

        protected static SemaphoreSlim DisableAllLock = new(1, 1);
        [Authorize(Roles = "SuperUser")]
        [HttpPost("DisableAll")]
        public async Task<IActionResult> DisableAll()
        {
            await DisableAllLock.WaitAsync();
            try
            {
                var items = await _repository.GetAllAsync<Language>();
                foreach (var item in items)
                {
                    item.IsDisabled = true;
                    item.DateUpdated = DateTime.UtcNow;
                }
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                DisableAllLock.Release();
            }
        }
    }
}
