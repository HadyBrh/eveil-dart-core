using HyveReactApp.Controllers;
using HyveReactApp.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class SliderActionDefinitionController : AbstractController<SliderActionDefinition>
    {
        public SliderActionDefinitionController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] SliderActionDefinition model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] SliderActionDefinition model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<SliderActionDefinition> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                var entityTypes = _appDbContext.Model.GetEntityTypes().Where(et => !et.IsOwned()).ToList();

                var result = entityTypes.Select(et => new
                {
                    EntityName = et.ClrType.Name,
                    TableName = et.GetTableName(),
                }).ToList();

                return Ok(new
                {
                    data = await BuildEntity(nameof(SliderActionDefinition)),
                    Entities = result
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
        public override async Task<IActionResult> Delete([FromBody] SliderActionDefinition model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] SliderActionDefinition model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] SliderActionDefinition model) => await base.EnableDisable(model);

    }
}
