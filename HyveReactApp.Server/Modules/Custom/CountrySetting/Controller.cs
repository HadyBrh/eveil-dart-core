using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class CountrySettingController : AbstractController<CountrySetting>
    {
        public CountrySettingController(IServiceProvider provider) : base(provider)
        {
        }

        //[HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] CountrySetting model) => await base.Add(model);

        //[HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] CountrySetting model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<CountrySetting> paging) => await base.GetPaged(paging);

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
                    name = $"{u.Name} - {u.Code}",
                }).ToListAsync();
                
                var Languages = await _appDbContext.Languages.Where(u => !u.IsDeleted && !u.IsDisabled).Select(u => new
                {
                    id = u.Id,
                    name = $"{u.Name} - {u.Code}",
                }).ToListAsync();

                return Ok(new
                {
                    Countries,
                    Languages,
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
        public override async Task<IActionResult> Delete([FromBody] CountrySetting model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] CountrySetting model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] CountrySetting model) => await base.EnableDisable(model);






        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CustomAdd([FromBody] CountrySetting model)
        {
            await AddLock.WaitAsync();
            try
            {
                if (model == null) { return BadRequest("Model is null"); }
                if(model.CountryId == Guid.Empty) { return BadRequest("Country is required"); }
                if(model.LanguageIds == null || model.LanguageIds.Count <= 0) { return BadRequest("At least one language is required"); }
                if(model.DefaultLanguageId == Guid.Empty) { return BadRequest("Default Language is required"); }
                if (!model.LanguageIds.Contains(model.DefaultLanguageId)) { return BadRequest("Default language must be one of the selected languages."); }
                    

                model.Initialize();
                model.Index = (await _repository.CountAsync<CountrySetting>(null)) + 1;

                foreach(var langId in model.LanguageIds)
                {
                    var countryLang = new CountryLanguage();
                    countryLang.Initialize();
                    countryLang.Index = (await _repository.CountAsync<CountryLanguage>(null)) + 1;
                    countryLang.CountrySettingId = model.Id;
                    countryLang.LanguageId = langId;
                    countryLang.IsDefault = langId == model.DefaultLanguageId;

                    _repository.Add(countryLang);
                }

                _repository.Add(model);
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                AddLock.Release();
            }
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CustomUpdate([FromBody] CountrySetting model)
        {
            await UpdateLock.WaitAsync();
            try
            {
                if (model == null) { return BadRequest("Model is null"); }
                if (model.CountryId == Guid.Empty) { return BadRequest("Country is required"); }
                if (model.LanguageIds == null || model.LanguageIds.Count == 0) { return BadRequest("At least one language is required"); }
                if (model.DefaultLanguageId == Guid.Empty) { return BadRequest("Default Language is required"); }
                if (!model.LanguageIds.Contains(model.DefaultLanguageId)) { return BadRequest("Default language must be one of the selected languages."); }

                var existing = await _repository.GetAsync<CountrySetting>(model.GetId());
                if (existing == null) return NotFound();

                existing.CountryId = model.CountryId;
                existing.DateUpdated = DateTime.UtcNow;

                var oldLanguages = await _repository.FindManyAsync<CountryLanguage>(cl => cl.CountrySettingId == existing.Id);
                foreach (var old in oldLanguages) { _repository.Remove(old); }
                foreach (var langId in model.LanguageIds)
                {
                    var cl = new CountryLanguage();
                    cl.Initialize();
                    cl.Index = (await _repository.CountAsync<CountryLanguage>(null)) + 1;
                    cl.CountrySettingId = existing.Id;
                    cl.LanguageId = langId;
                    cl.IsDefault = langId == model.DefaultLanguageId;
                    cl.DateCreated = DateTime.UtcNow;
                    cl.DateUpdated = DateTime.UtcNow;
                    cl.IsDisabled = false;
                    cl.IsDeleted = false;

                    _repository.Add(cl);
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
                UpdateLock.Release();
            }
        }

    }
}
