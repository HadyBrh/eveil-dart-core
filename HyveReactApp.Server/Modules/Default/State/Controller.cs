using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NodaTime;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class StateController : AbstractController<State>
    {
        public StateController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] State model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] State model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<State> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                var Countries = await _appDbContext.Countries.Where(u => !u.IsDeleted && !u.IsDisabled).Select(u => new
                {
                    id = u.Id,
                    name = u.Name,
                }).ToListAsync();

                return Ok(new
                {
                    Countries,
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
        public override async Task<IActionResult> Delete([FromBody] State model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] State model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] State model) => await base.EnableDisable(model);
    }
}
