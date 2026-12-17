using HyveReactApp.Controllers;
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
    public class AreaController : AbstractController<Area>
    {
        public AreaController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Area model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Area model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Area> paging) => await base.GetPaged(paging);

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
        public override async Task<IActionResult> Delete([FromBody] Area model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] Area model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] Area model) => await base.EnableDisable(model);

        static SemaphoreSlim GetStatesLock = new SemaphoreSlim(1, 1);
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("GetStates")]
        public async Task<IActionResult> GetStates([FromBody] IdModel model)
        {
            await GetStatesLock.WaitAsync();
            try
            {
                if (model == null || model.id == null || model.id == Guid.Empty)
                {
                    var template = LocalizationUtility.T(RequestLang, "SELECT_COUNTRY");
                    return BadRequest(new { message = template });
                }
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
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("GetCities")]
        public async Task<IActionResult> GetCities([FromBody] IdModel model)
        {
            await GetCitiesLock.WaitAsync();
            try
            {
                if (model == null || model.id == null || model.id == Guid.Empty)
                {
                    var template = LocalizationUtility.T(RequestLang, "SELECT_STATE");
                    return BadRequest(new { message = template });
                }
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
    }
}
