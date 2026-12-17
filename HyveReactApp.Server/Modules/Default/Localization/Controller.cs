using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.ObjectOutputs;
using HyveReactApp.Repositories;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class EntityDefinitionController : AbstractController<EntityDefinition>
    {
        public EntityDefinitionController(IServiceProvider provider) : base(provider)
        {
        }

        //[HttpPost("Add")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> Add([FromBody] EntityDefinition model) => await base.Add(model);

        //[HttpPost("Update")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> Update([FromBody] EntityDefinition model) => await base.Update(model);

        //[HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<EntityDefinition> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                // get all EF model types
                var entityTypes = _appDbContext.Model.GetEntityTypes()
                    .Where(et => !et.IsOwned())
                    .ToList();

                var result = entityTypes.Select(et => new
                {
                    EntityName = et.ClrType.Name,
                    TableName = et.GetTableName(),
                    Properties = et.GetProperties().Select(p => new
                    {
                        PropertyName = p.Name,
                        DataType = p.ClrType.Name,
                        IsKey = p.IsPrimaryKey()
                    })
                });

                return Ok(new
                {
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


        [Authorize(Roles = "SuperUser")]
        [HttpPost("Delete")]
        public override async Task<IActionResult> Delete([FromBody] EntityDefinition model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] EntityDefinition model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] EntityDefinition model) => await base.EnableDisable(model);


        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser")]
        public async Task<IActionResult> CustomAdd([FromBody] EntityDefinition model)
        {
            await AddLock.WaitAsync();

            try
            {
                if (model == null)
                {
                    var template = LocalizationUtility.T(RequestLang, "INVALID_MODEL");
                    return BadRequest(new { message = template });
                }
                if(model.EntityPropertyDefinitions == null || model.EntityPropertyDefinitions.Count <= 0)
                {
                    var template = LocalizationUtility.T(RequestLang, "MULTI_LANG_PROP");
                    return BadRequest(new { message = template });
                }

                model.Initialize();
                model.Index = (await _repository.CountAsync<EntityDefinition>(null)) + 1;
                _repository.Add(model);

                foreach (var prop in model.EntityPropertyDefinitions)
                {
                    prop.Initialize();
                    prop.Index = (await _repository.CountAsync<EntityPropertyDefinition>(null)) + 1;
                    prop.EntityDefinitionId = model.Id;
                    _repository.Add(prop);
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
                AddLock.Release();
            }
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser")]
        public async Task<IActionResult> CustomUpdate([FromBody] EntityDefinition model)
        {
            await UpdateLock.WaitAsync();

            try
            {
                if (model == null)
                {
                    var template = LocalizationUtility.T(RequestLang, "INVALID_MODEL");
                    return BadRequest(new { message = template });
                }
                if (model.EntityPropertyDefinitions == null || model.EntityPropertyDefinitions.Count <= 0)
                {
                    var template = LocalizationUtility.T(RequestLang, "MULTI_LANG_PROP");
                    return BadRequest(new { message = template });
                }

                var item = await _repository.GetAsync<EntityDefinition>(model.Id);
                if (item == null)
                {
                    var template = LocalizationUtility.T(RequestLang, "ENTITY_DEFINITION_NOT_FOUND");
                    return BadRequest(new { message = template });
                }

                item.Update(model);

                var existingProps = item.EntityPropertyDefinitions.ToList();
                var postedProps = model.EntityPropertyDefinitions;

                // Remove properties no longer selected
                foreach (var oldProp in existingProps)
                {
                    if (!postedProps.Any(p => p.PropertyName == oldProp.PropertyName))
                    {
                        _appDbContext.Remove(oldProp);
                    }
                }

                // Add new properties or update existing ones
                foreach (var newProp in postedProps)
                {
                    var dbProp = existingProps.FirstOrDefault(p => p.PropertyName == newProp.PropertyName);

                    if (dbProp == null)
                    {
                        newProp.Initialize();
                        newProp.Index = (await _repository.CountAsync<EntityPropertyDefinition>(null)) + 1;
                        newProp.EntityDefinitionId = item.Id;
                        newProp.Initialize();
                        newProp.Index = (await _repository.CountAsync<EntityPropertyDefinition>(null)) + 1;

                        _repository.Add(newProp);
                    }
                    else
                    {
                        dbProp.IsMultiLanguage = newProp.IsMultiLanguage;
                    }
                }

                await _repository.SaveChangesAsync();
                return Ok(new { message = "Updated successfully." });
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


        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser")]
        public async Task<IActionResult> CustomGetPaged([FromBody] PagingModel<EntityDefinition> paging)
        {
            await GetPagedLock.WaitAsync();
            try
            {
                var pagedResult = await _repository.GetPagedAsync(paging);
                if (pagedResult == null) { return BadRequest("No data found"); }

                if (!string.IsNullOrEmpty(paging.Search)) { pagedResult.Items = pagedResult.Items.Where(u => u.EntityName.ToLower().Contains(paging.Search.ToLower())).ToList(); }

                var definitionIds = pagedResult.Items.Select(x => x.Id).ToList();
                var savedProperties = await _appDbContext.Set<EntityPropertyDefinition>().Where(x => definitionIds.Contains(x.EntityDefinitionId)).ToListAsync();

                var itemsWithProps = pagedResult.Items.Select(entity =>
                {
                    var efType = _appDbContext.Model.GetEntityTypes().FirstOrDefault(e => e.ClrType.Name == entity.EntityName);
                    var efProps = efType?.GetProperties().Select(p => new
                        {
                            PropertyName = p.Name,
                            DataType = p.ClrType.Name,
                            IsKey = p.IsPrimaryKey(),
                            IsMultiLanguage = savedProperties.Any(sp => sp.EntityDefinitionId == entity.Id && sp.PropertyName == p.Name && sp.IsMultiLanguage)
                        }).ToList();

                    bool entityML = efProps?.Any(p => p.IsMultiLanguage) ?? false;
                    return new
                    {
                        entity.Id,
                        entity.EntityName,
                        entity.IsDisabled,
                        entity.IsDeleted,
                        IsMultiLanguage = entityML,
                        Properties = efProps
                    };
                }).ToList();

                var result = new
                {
                    pagedResult.TotalCount,
                    pagedResult.PageNumber,
                    pagedResult.PageSize,
                    Items = itemsWithProps
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetPagedLock.Release();
            }
        }


    }
}
