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
    public class CurrencyController : AbstractController<Currency>
    {
        public CurrencyController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Currency model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Currency model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Currency> paging) => await base.GetPaged(paging);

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
        public override async Task<IActionResult> Delete([FromBody] Currency model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] Currency model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] Currency model) => await base.EnableDisable(model);
    }
}
