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
    public class CountryLanguageController : AbstractController<CountryLanguage>
    {
        public CountryLanguageController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] CountryLanguage model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] CountryLanguage model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<CountryLanguage> paging) => await base.GetPaged(paging);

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
        public override async Task<IActionResult> Delete([FromBody] CountryLanguage model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] CountryLanguage model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] CountryLanguage model) => await base.EnableDisable(model);
    }
}
