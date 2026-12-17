using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.ObjectOutputs;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;

namespace HyveReactApp.Controllers
{
    [ApiController]
    [Route("api/[controller]/[action]")]
    public abstract class AbstractController<TEntity> : BaseController where TEntity : Entity<TEntity>
    {
        protected AbstractController(IServiceProvider provider) : base(provider)
        {
        }

        // SECURITY: the generic actions below have no [Authorize]. Child controllers override the
        // ones they use (with their own role checks) and sometimes call base.X() from there —
        // that path is untouched. But a base action that a child does NOT override is still
        // routed (e.g. GET /api/Order, GET /api/Order/{id}) and would serve the whole table to
        // anyone. So when the running action IS the base method itself, only staff may use it.
        private bool IsBaseRouteCall =>
            ControllerContext?.ActionDescriptor is ControllerActionDescriptor d
            && d.MethodInfo.DeclaringType is Type t && t.IsGenericType
            && t.GetGenericTypeDefinition() == typeof(AbstractController<>);

        protected IActionResult DenyBaseRoute()
        {
            if (!IsBaseRouteCall) return null;
            if (User?.IsInRole("SuperUser") == true || User?.IsInRole("Admin") == true) return null;
            return User?.Identity?.IsAuthenticated == true ? StatusCode(StatusCodes.Status403Forbidden) : Unauthorized();
        }

        protected static SemaphoreSlim AddLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> Add(TEntity model)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            await AddLock.WaitAsync();
            try
            {
                if (model == null) { return BadRequest("Model is null"); }

                model.Initialize();
                model.Index = (await _repository.CountAsync<TEntity>(null)) + 1;
                _repository.Add(model);

                if (model.Translations != null)
                {
                    var entityName = typeof(TEntity).Name;
                    await SaveTranslations<TEntity>(model.Id, entityName, model.Translations);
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

        protected static SemaphoreSlim UpdateLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> Update(TEntity model)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            await UpdateLock.WaitAsync();
            try
            {
                var existing = await _repository.GetAsync<TEntity>(model.GetId());
                if (existing == null) { return NotFound(); }

                existing.Update(model);

                if (model.Translations != null)
                {
                    var entityName = typeof(TEntity).Name;
                    await SaveTranslations<TEntity>(model.Id, entityName, model.Translations);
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

        protected static SemaphoreSlim GetPagedLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> GetPaged(PagingModel<TEntity> paging)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                var pagedResult = await _repository.GetPagedAsync(paging);

                // --- LOAD TRANSLATIONS ---
                await LoadEntityTranslations(pagedResult.Items);

                // Dynamically resolve ObjectOutput
                var objectOutputType = typeof(AbstractObjectOutput<>).MakeGenericType(typeof(TEntity));
                var outputInstanceType = AppDomain.CurrentDomain
                    .GetAssemblies()
                    .SelectMany(x => x.GetTypes())
                    .Where(x => objectOutputType.IsAssignableFrom(x) && !x.IsAbstract && !x.IsInterface)
                    .FirstOrDefault();

                if (outputInstanceType != null)
                {
                    Guid? langId = await GetLangId();

                    var outputObj = Activator.CreateInstance(outputInstanceType);

                    // Inject language
                    outputInstanceType.GetProperty("CurrentLangId")?.SetValue(outputObj, langId);

                    var webMethod = outputObj.GetType().GetMethod("Web", new[] { typeof(List<TEntity>) });

                    if (webMethod != null)
                    {
                        var formattedItems = webMethod.Invoke(outputObj, new object[] { pagedResult.Items });

                        return Ok(new
                        {
                            paging.PageNumber,
                            paging.PageSize,
                            pagedResult.TotalCount,
                            Items = formattedItems
                        });
                    }
                }


                return Ok(pagedResult);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }



        protected static SemaphoreSlim GetAllLock = new(1, 1);
        [HttpGet]
        public virtual async Task<IActionResult> GetAll()
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                var result = await _repository.GetAllAsync<TEntity>();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }

        protected static SemaphoreSlim GetLock = new(1, 1);
        [HttpGet("{id}")]
        public virtual async Task<IActionResult> Get(Guid id)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            // (global lock removed: it made every user wait for the previous request)
            try
            {
                var result = await _repository.GetAsync<TEntity>(id);
                if (result == null)
                    return NotFound();

                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
            }
        }

        protected static SemaphoreSlim DeleteLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> Delete(TEntity model)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            await DeleteLock.WaitAsync();
            try
            {
                var existing = await _repository.GetAsync<TEntity>(model.GetId());
                if (existing == null) { return NotFound(); }

                _repository.Delete(existing);
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                DeleteLock.Release();
            }
        }
        
        protected static SemaphoreSlim GetFormDataLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> GetFormData()
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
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
        
        protected static SemaphoreSlim EnableDisableLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> EnableDisable(TEntity model)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            await EnableDisableLock.WaitAsync();
            try
            {
                var existing = await _repository.GetAsync<TEntity>(model.GetId());
                if (existing == null) { return NotFound(); }

                _repository.EnableDisable(existing);
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                EnableDisableLock.Release();
            }
        }
        
        protected static SemaphoreSlim RestoreLock = new(1, 1);
        [HttpPost]
        public virtual async Task<IActionResult> Restore(TEntity model)
        {
            if (DenyBaseRoute() is IActionResult denied) return denied;
            await RestoreLock.WaitAsync();
            try
            {
                var existing = await _repository.GetAsync<TEntity>(model.GetId());
                if (existing == null) { return NotFound(); }

                _repository.Restore(existing);
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                RestoreLock.Release();
            }
        }

        protected async Task<object> BuildEntity(string entityName)
        {
            var entity = await _appDbContext.EntityDefinitions.Include(e => e.EntityPropertyDefinitions).FirstOrDefaultAsync(e => e.EntityName == entityName);
            var languages = await _appDbContext.Languages.Where(l => !l.IsDeleted && !l.IsDisabled)
                .Select(l => new
                {
                    id = l.Id,
                    name = l.Name,
                    code = l.Code
                }).ToListAsync();

            return new
            {
                languages,
                entityDefinition = entity == null ? null : new
                {
                    entity.EntityName,
                    entity.IsMultiLanguage,
                    properties = entity.EntityPropertyDefinitions.Select(p => new {
                        p.PropertyName,
                        p.IsMultiLanguage
                    }).ToList()
                }
            };
        }
        protected async Task<object> BuildEntityCountry(string entityName, Guid? langId)
        {
            // --- Load countries ids ---
            var countryIds = await _appDbContext.Countries.Where(c => !c.IsDeleted && !c.IsDisabled).Select(c => c.Id).ToListAsync();
            // --- Load translations for Country.Name ---
            var countryTranslations = await _appDbContext.EntityValues.Include(v => v.EntityPropertyDefinition).Where(v => countryIds.Contains(v.EntityId) && v.EntityPropertyDefinition.PropertyName == "Name").ToListAsync();
            var groupedTranslations = countryTranslations.GroupBy(v => v.EntityId)
                .ToDictionary(
                    g => g.Key,
                    g => g.ToDictionary(
                        x => x.LanguageId,
                        x => x.Value
                    )
                );

            // --- Load countries with translated name ---
            var countries = await _appDbContext.Countries.Where(c => !c.IsDeleted && !c.IsDisabled)
                .Select(c => new
                {
                    id = c.Id,
                    name =
                        groupedTranslations.ContainsKey(c.Id) && langId.HasValue &&
                        groupedTranslations[c.Id].ContainsKey(langId.Value)
                            ? groupedTranslations[c.Id][langId.Value]
                            : c.Name, // fallback

                    languages = c.CountrySettings.Where(cs => !cs.IsDeleted && !cs.IsDisabled).SelectMany(cs => cs.CountryLanguages).Where(cl => !cl.IsDeleted && !cl.IsDisabled).GroupBy(cl => cl.LanguageId)
                        .Select(g => new
                        {
                            id = g.First().Language.Id,
                            name = g.First().Language.Name,
                            isDefault = g.First().IsDefault
                        }).ToList()
                }).ToListAsync();

            // --- Load entity definition ---
            var entity = await _appDbContext.EntityDefinitions.Include(e => e.EntityPropertyDefinitions).FirstOrDefaultAsync(e => e.EntityName == entityName);

            return new
            {
                countries,
                entityDefinition = entity == null ? null : new
                {
                    entity.EntityName,
                    entity.IsMultiLanguage,
                    properties = entity.EntityPropertyDefinitions.Select(p => new {
                        p.PropertyName,
                        p.IsMultiLanguage
                    }).ToList()
                }
            };
        }

        protected async Task<object> BuildEntityByCountry(string entityName, Guid countryId, Guid? langId)
        {
            // -------------------------------
            // Load entity definition
            // -------------------------------
            var entityDef = await _appDbContext.EntityDefinitions
                .Include(e => e.EntityPropertyDefinitions)
                .FirstOrDefaultAsync(e => e.EntityName == entityName);

            // -------------------------------
            // Load country languages
            // -------------------------------
            var countryLanguages = await _appDbContext.CountryLanguages
                .Include(cl => cl.Language)
                .Where(cl =>
                    cl.CountrySetting.CountryId == countryId &&
                    !cl.IsDeleted &&
                    !cl.IsDisabled
                )
                .GroupBy(cl => cl.LanguageId)
                .Select(g => new
                {
                    id = g.First().Language.Id,
                    name = g.First().Language.Name,
                    code = g.First().Language.Code,
                    isDefault = g.First().IsDefault
                })
                .ToListAsync();

            // -------------------------------
            // Load translated country name
            // -------------------------------
            var country = await _appDbContext.Countries
                .Where(c => c.Id == countryId && !c.IsDeleted && !c.IsDisabled)
                .Select(c => new
                {
                    id = c.Id,
                    name = c.Name,
                    translatedName = _appDbContext.EntityValues
                        .Where(v =>
                            v.EntityId == c.Id &&
                            v.LanguageId == langId &&
                            v.EntityPropertyDefinition.PropertyName == "Name"
                        )
                        .Select(v => v.Value)
                        .FirstOrDefault() ?? c.Name
                })
                .FirstOrDefaultAsync();

            return new
            {
                country,
                languages = countryLanguages,
                entityDefinition = entityDef == null
                    ? null
                    : new
                    {
                        entityDef.EntityName,
                        entityDef.IsMultiLanguage,
                        properties = entityDef.EntityPropertyDefinitions.Select(p => new
                        {
                            p.PropertyName,
                            p.IsMultiLanguage
                        }).ToList()
                    }
            };
        }


        protected async Task<object> BuildTranslatedCountry(Guid? langId)
        {
            // --- Load countries ids ---
            var countryIds = await _appDbContext.Countries.Where(c => !c.IsDeleted && !c.IsDisabled).Select(c => c.Id).ToListAsync();

            // --- Load translations for Country.Name ---
            var countryTranslations = await _appDbContext.EntityValues.Include(v => v.EntityPropertyDefinition).Where(v => countryIds.Contains(v.EntityId) && v.EntityPropertyDefinition.PropertyName == "Name").ToListAsync();
            var groupedTranslations = countryTranslations.GroupBy(v => v.EntityId)
                .ToDictionary(
                    g => g.Key,
                    g => g.ToDictionary(
                        x => x.LanguageId,
                        x => x.Value
                    )
                );

            // --- Load countries with translated name ---
            var countries = await _appDbContext.Countries.Where(c => !c.IsDeleted && !c.IsDisabled)
                .Select(c => new
                {
                    id = c.Id,
                    name =
                        groupedTranslations.ContainsKey(c.Id) && langId.HasValue &&
                        groupedTranslations[c.Id].ContainsKey(langId.Value)
                            ? groupedTranslations[c.Id][langId.Value]
                            : c.Name, // fallback

                    languages = c.CountrySettings.Where(cs => !cs.IsDeleted && !cs.IsDisabled).SelectMany(cs => cs.CountryLanguages).Where(cl => !cl.IsDeleted && !cl.IsDisabled).GroupBy(cl => cl.LanguageId)
                        .Select(g => new
                        {
                            id = g.First().Language.Id,
                            name = g.First().Language.Name,
                            isDefault = g.First().IsDefault
                        }).ToList()
                }).ToListAsync();

            return new
            {
                countries,
            };
        }

        protected async Task SaveTranslations<TTransEntity>(Guid entityId, string entityName, Dictionary<string, Dictionary<Guid, string>> translations) where TTransEntity : class
        {
            // 1. Get entity definition
            var entityDef = await _appDbContext.EntityDefinitions.Include(e => e.EntityPropertyDefinitions).FirstOrDefaultAsync(e => e.EntityName == entityName);
            if (entityDef == null) return;

            // 2. Load the Entity (Company, Store, Vendor...)
            var entity = await _appDbContext.Set<TTransEntity>().FindAsync(entityId);

            // 3. Get the country default language (IMPORTANT)
            Guid? defaultLanguageId = null;

            //if (entity is Company company)
            //{
            //    var countryLangs = await _appDbContext.CountryLanguages.Where(cl => cl.CountrySetting.CountryId == company.CountryId && !cl.IsDeleted && !cl.IsDisabled).Include(cl => cl.Language).ToListAsync();
            //    defaultLanguageId = countryLangs.FirstOrDefault(cl => cl.IsDefault)?.LanguageId;
            //}

            // ----------------------------------------------------------------------------------------------------
            // SAVE MULTI-LANGUAGE VALUES INTO EntityValues TABLE
            // ----------------------------------------------------------------------------------------------------
            foreach (var propEntry in translations) // Example: "Name", "Description"
            {
                var propertyDef = entityDef.EntityPropertyDefinitions.FirstOrDefault(p => p.PropertyName == propEntry.Key && p.IsMultiLanguage);

                if (propertyDef == null) continue;

                foreach (var langEntry in propEntry.Value) // languageId : text
                {
                    var languageId = langEntry.Key;
                    var value = langEntry.Value;
                    var existing = await _appDbContext.EntityValues.FirstOrDefaultAsync(v => v.EntityId == entityId && v.EntityPropertyDefinitionId == propertyDef.Id && v.LanguageId == languageId);
                    if (existing == null)
                    {
                        var newValue = new EntityValue
                        {
                            Id = Guid.NewGuid(),
                            EntityId = entityId,
                            EntityPropertyDefinitionId = propertyDef.Id,
                            LanguageId = languageId,
                            Value = value
                        };
                        _repository.Add(newValue);
                    }
                    else
                    {
                        if (existing.Value != value)
                        {
                            existing.Value = value;
                            _repository.Update(existing);
                        }
                    }
                }

                //-------------------------------------------------------
                // ALWAYS SAVE ENGLISH TRANSLATION INTO BASE ENTITY NAME
                //-------------------------------------------------------
                var englishLangId = await GetEnglishLanguageId();
                string englishText = null;

                if (englishLangId.HasValue) { propEntry.Value.TryGetValue(englishLangId.Value, out englishText); }

                // Only override table field if English exists
                if (!string.IsNullOrWhiteSpace(englishText))
                {
                    var propertyName = propEntry.Key; // "Name" or "Description"
                    var propInfo = entity.GetType().GetProperty(propertyName);

                    if (propInfo != null && propInfo.CanWrite) { propInfo.SetValue(entity, englishText); }
                }

            }
        }

        protected async Task<bool> TranslationExists<TEntity>(
    Guid? currentEntityId,
    string propertyName,
    Guid languageId,
    string value,
    Expression<Func<TEntity, bool>> condition = null)
    where TEntity : class
        {
            var entityName = typeof(TEntity).Name;

            var entityDef = await _appDbContext.EntityDefinitions
                .Include(e => e.EntityPropertyDefinitions)
                .FirstOrDefaultAsync(e => e.EntityName == entityName);

            if (entityDef == null) return false;

            var propertyDef = entityDef.EntityPropertyDefinitions
                .FirstOrDefault(p => p.PropertyName == propertyName && p.IsMultiLanguage);

            if (propertyDef == null) return false;

            // Filter entities FIRST
            var entitiesQuery = _appDbContext.Set<TEntity>().AsQueryable();

            if (condition != null)
                entitiesQuery = entitiesQuery.Where(condition);

            // Get entity ids that match the condition
            var entityIds = entitiesQuery.Select(e => EF.Property<Guid>(e, "Id"));

            // Now check translations only for those entities
            return await _appDbContext.EntityValues.AnyAsync(v =>
                v.EntityPropertyDefinitionId == propertyDef.Id &&
                v.LanguageId == languageId &&
                v.Value.ToLower() == value.ToLower() &&
                entityIds.Contains(v.EntityId) &&
                (currentEntityId == null || v.EntityId != currentEntityId)
            );
        }


        protected async Task LoadEntityTranslations<TItem>(List<TItem> items) where TItem : Entity<TItem>
        {
            if (items == null || items.Count == 0)
                return;

            var entityIds = items.Select(x => x.Id).ToList();
            var values = await _appDbContext.EntityValues.Include(v => v.EntityPropertyDefinition).Where(v => entityIds.Contains(v.EntityId)).ToListAsync();

            var grouped = values.GroupBy(v => v.EntityId).ToDictionary(
                    g => g.Key,
                    g => g.GroupBy(v => v.EntityPropertyDefinition.PropertyName)
                        .ToDictionary(
                            p => p.Key,
                            p => p.ToDictionary(x => x.LanguageId, x => x.Value)
                        )
                );

            foreach (var item in items)
            {
                if (grouped.TryGetValue(item.Id, out var dict)) { item.Translations = dict; }
            }
        }

        protected async Task<Guid?> GetEnglishLanguageId()
        {
            var lang = await _appDbContext.Languages.Where(l => l.Code.ToLower() == "en").Select(l => (Guid?)l.Id).FirstOrDefaultAsync();
            return lang;
        }


    }
}
