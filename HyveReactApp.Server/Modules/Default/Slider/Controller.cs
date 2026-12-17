using HyveReactApp.Controllers;
using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class SliderController : AbstractController<Slider>
    {
        public SliderController(IServiceProvider provider) : base(provider)
        {
        }

        //[HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Slider model) => await base.Add(model);

        //[HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Slider model) => await base.Update(model);

        //[HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Slider> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                //var actionTypes = (await _repository.FindManyAsync<SliderActionDefinition>(u => !u.IsDeleted && !u.IsDisabled))
                //                  .Select(u => new
                //                  {
                //                      id = u.Id,
                //                      name = u.Name,
                //                      requiresEntity = u.RequiresEntity,
                //                      requiresUrl = u.RequiresUrl,
                //                      targetEntity = u.TargetEntity
                //                  });

                var actionTypes = (await _repository.FindManyAsync<SliderActionDefinition>(u => !u.IsDeleted && !u.IsDisabled))
                                  .Select(u => new KeyValueObject(u.Id, u.Name)
                                  {
                                      Data = new
                                      {
                                          u.RequiresEntity,
                                          u.RequiresUrl,
                                          u.TargetEntity,
                                      }
                                  });

                return Ok(new
                {
                    positions = SliderPosition.All.EnumToKeyValueObject(),
                    platforms = SliderPlatform.Both.EnumToKeyValueObject(),
                    actionTypes,
                    itemTypes = SliderItemType.Ad.EnumToKeyValueObject(),
                    data = await BuildEntity(nameof(SliderItem))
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
        public override async Task<IActionResult> Delete([FromBody] Slider model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] Slider model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] Slider model) => await base.EnableDisable(model);




        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CustomAdd([FromForm] Slider model)
        {
            await AddLock.WaitAsync();
            try
            {
                if (model == null) { return BadRequest("Model is null"); }
                if (model.Items == null || model.Items.Count <= 0) { return BadRequest("Please add at lease one item."); }

                model.Initialize();
                model.Index = (await _repository.CountAsync<Slider>(null)) + 1;
                _repository.Add(model);

                if (model.Translations != null) { await SaveTranslations<Slider>(model.Id, nameof(Slider), model.Translations); }

                if(model.Items != null && model.Items.Count > 0)
                {
                    foreach(var item in model.Items)
                    {
                        var validation = await ValidateSliderItemAsync(item);
                        if (validation != null) { return validation; }

                        item.SliderId = model.Id;
                        item.Initialize();

                        if (item.ImageFile != null && item.ImageFile.Length > 0)
                        {
                            var uploadsDir = Path.Combine(_env.WebRootPath, "uploads");
                            if (!Directory.Exists(uploadsDir)) { Directory.CreateDirectory(uploadsDir); }
                            var uniqueFileName = HyveReactApp.Utilities.UploadSafety.ImageFileName(item.ImageFile);
                            var filePath = Path.Combine(uploadsDir, uniqueFileName);
                            using (var stream = new FileStream(filePath, FileMode.Create)) { await item.ImageFile.CopyToAsync(stream); }
                            item.Image = $"/uploads/{uniqueFileName}";
                        }

                        _repository.Add(item);
                        if (item.Translations != null) { await SaveTranslations<SliderItem>(item.Id, nameof(SliderItem), item.Translations); }
                    }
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
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CustomUpdate([FromForm] Slider model)
        {
            await UpdateLock.WaitAsync();
            try
            {
                if (model == null || model.Id == Guid.Empty)
                    return BadRequest(new { message = "Model is empty." });

                var slider = await _repository.FindAsync<Slider>(
                    x => x.Id == model.Id && !x.IsDeleted
                );

                if (slider == null)
                    return BadRequest(new { message = "Slider not found." });

                // -----------------------
                // Update slider fields (TRACKED)
                // -----------------------
                slider.Name = model.Name;
                slider.Position = model.Position;
                slider.Platform = model.Platform;
                slider.DateUpdated = DateTime.UtcNow;

                // -----------------------
                // Load existing items (TRACKED)
                // -----------------------
                var existingItems = await _repository.FindManyAsync<SliderItem>(
                    x => x.SliderId == slider.Id && !x.IsDeleted
                );

                var incomingItems = model.Items ?? new List<SliderItem>();

                // -----------------------
                // Soft-delete removed items
                // -----------------------
                foreach (var oldItem in existingItems)
                {
                    if (!incomingItems.Any(i => i.Id == oldItem.Id))
                    {
                        oldItem.IsDeleted = true;
                        oldItem.DateUpdated = DateTime.UtcNow;
                    }
                }

                // -----------------------
                // Add / Update items
                // -----------------------
                foreach (var item in incomingItems)
                {
                    var validation = await ValidateSliderItemAsync(item);
                    if (validation != null) { return validation; }

                    if (item.Id != Guid.Empty)
                    {
                        // UPDATE EXISTING (TRACKED)
                        var entity = existingItems.FirstOrDefault(x => x.Id == item.Id);
                        if (entity == null) continue;
                        item.SliderId = slider.Id;

                        if (item.ImageFile != null && item.ImageFile.Length > 0)
                        {
                            var uploadsDir = Path.Combine(_env.WebRootPath, "uploads");
                            Directory.CreateDirectory(uploadsDir);

                            var fileName = HyveReactApp.Utilities.UploadSafety.ImageFileName(item.ImageFile);
                            var path = Path.Combine(uploadsDir, fileName);

                            using var stream = new FileStream(path, FileMode.Create);
                            await item.ImageFile.CopyToAsync(stream);

                            entity.Image = $"/uploads/{fileName}";
                        }

                        if (item.Translations != null)
                        {
                            await SaveTranslations<SliderItem>(item.Id, nameof(SliderItem), item.Translations);
                        }

                        entity.Update(item);
                        entity.Index = item.Index;
                        entity.IsDeleted = false;
                        entity.DateUpdated = DateTime.UtcNow;
                    }
                    else
                    {
                        // ADD NEW
                        var entity = new SliderItem
                        {
                            SliderId = slider.Id
                        };
                        entity.Index = item.Index;
                        entity.Initialize();
                        entity.Update(item);

                        if (item.ImageFile != null && item.ImageFile.Length > 0)
                        {
                            var uploadsDir = Path.Combine(_env.WebRootPath, "uploads");
                            Directory.CreateDirectory(uploadsDir);

                            var fileName = HyveReactApp.Utilities.UploadSafety.ImageFileName(item.ImageFile);
                            var path = Path.Combine(uploadsDir, fileName);

                            using var stream = new FileStream(path, FileMode.Create);
                            await item.ImageFile.CopyToAsync(stream);

                            entity.Image = $"/uploads/{fileName}";
                        }

                        _repository.Add(entity);

                        if (item.Translations != null)
                        {
                            await SaveTranslations<SliderItem>(entity.Id, nameof(SliderItem), item.Translations);
                        }
                    }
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

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CustomGetPaged([FromBody] PagingModel<Slider> paging)
        {
            await GetPagedLock.WaitAsync();
            try
            {
                var pagedResult = await _repository.GetPagedAsync(paging);
                Guid? langId = await GetLangId();
                await LoadEntityTranslations(pagedResult.Items);

                foreach (var item in pagedResult.Items)
                {
                    await LoadEntityTranslations<SliderItem>(item.Items);
                }

                SliderObjectOutput output = new SliderObjectOutput();
                output.CurrentLangId = langId;
                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    pagedResult.TotalCount,
                    Items = output.Web(pagedResult.Items)
                });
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

        [HttpPost("GetEntityData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> GetEntityData([FromBody] AppObject model)
        {
            if (string.IsNullOrWhiteSpace(model?.Data1))
                return BadRequest("Entity is required.");

            // Resolve entity type (Product, Category, CmsPage, etc.)
            var entityType = ResolveEntityType(model.Data1);

            if (entityType == null)
                return BadRequest($"Entity '{model.Data1}' not found.");

            // Must inherit Entity<T>
            if (!IsEntityType(entityType))
                return BadRequest("Invalid entity type.");

            // Build expression: x => !x.IsDeleted && !x.IsDisabled
            var parameter = Expression.Parameter(entityType, "x");

            var isDeletedProp = Expression.Property(parameter, "IsDeleted");
            var isDisabledProp = Expression.Property(parameter, "IsDisabled");

            var condition = Expression.AndAlso(
                Expression.Equal(isDeletedProp, Expression.Constant(false)),
                Expression.Equal(isDisabledProp, Expression.Constant(false))
            );

            var lambda = Expression.Lambda(condition, parameter);

            // Call FindManyAsync<TEntity>(Expression<Func<TEntity,bool>>) dynamically
            var method = typeof(IApiRepository)
                .GetMethod(nameof(IApiRepository.FindManyAsync))
                ?.MakeGenericMethod(entityType);

            if (method == null)
                return BadRequest("Repository method not found.");

            var task = (Task)method.Invoke(_repository, new object[] { lambda });
            await task.ConfigureAwait(false);

            var resultProperty = task.GetType().GetProperty("Result");
            var entities = (IEnumerable<object>)resultProperty.GetValue(task);

            // Resolve display field safely
            var displayProp = ResolveDisplayProperty(entityType);

            var output = entities.Select(e => new
            {
                id = entityType.GetProperty("Id")?.GetValue(e),
                name = entityType.GetProperty(displayProp)?.GetValue(e)?.ToString()
                       ?? entityType.GetProperty("Id")?.GetValue(e)?.ToString()
            });

            return Ok(output);
        }


        private Type ResolveEntityType(string entityName)
        {
            return AppDomain.CurrentDomain
                .GetAssemblies()
                .SelectMany(a =>
                {
                    try { return a.GetTypes(); }
                    catch { return Array.Empty<Type>(); }
                })
                .FirstOrDefault(t =>
                    t.IsClass &&
                    !t.IsAbstract &&
                    t.Name.Equals(entityName, StringComparison.OrdinalIgnoreCase));
        }

        private static bool IsEntityType(Type type)
        {
            return type.BaseType != null &&
                   type.BaseType.IsGenericType &&
                   type.BaseType.GetGenericTypeDefinition() == typeof(Entity<>);
        }

        private static string ResolveDisplayProperty(Type entityType)
        {
            if (entityType.GetProperty("Name") != null)
                return "Name";

            if (entityType.GetProperty("Title") != null)
                return "Title";

            if (entityType.GetProperty("Code") != null)
                return "Code";

            return "Id"; // guaranteed fallback
        }

        private async Task<IActionResult> ValidateSliderItemAsync(SliderItem item)
        {
            // Load action definition
            if(item.SliderActionDefinitionId == null || item.SliderActionDefinitionId == Guid.Empty) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SLIDER_INVALID_ACTION") }); }
            var actionDef = await _repository.FindAsync<SliderActionDefinition>(x => x.Id == item.SliderActionDefinitionId && !x.IsDeleted && !x.IsDisabled);
            if (actionDef == null) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SLIDER_INVALID_ACTION") }); }
            
            if (item.Id == Guid.Empty && item.ImageFile == null) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "ERR_FIELD_REQUIRED", new() { { "field", LocalizationUtility.T(RequestLang, "FIELD_IMAGE") } }) }); }
            if (actionDef.RequiresEntity && !item.ActionEntityId.HasValue) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SLIDER_ENTITY_REQUIRED") }); }
            if (actionDef.RequiresUrl && string.IsNullOrWhiteSpace(item.ActionUrl)) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SLIDER_URL_REQUIRED") }); }

            if (item.ItemType == SliderItemType.Ad)
            {
                if (!item.StartDate.HasValue || !item.EndDate.HasValue) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SLIDER_AD_DATES_REQUIRED") }); }
                if (item.StartDate >= item.EndDate) { return BadRequest(new { message = LocalizationUtility.T(RequestLang, "SLIDER_DATE_RANGE_INVALID") }); }
            }

            return null;
        }

    }
}
