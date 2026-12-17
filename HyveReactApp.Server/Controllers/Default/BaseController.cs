using HyveReactApp.Models;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace HyveReactApp.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BaseController : ControllerBase
    {
        protected readonly IServiceProvider _provider;
        protected readonly AppDbContext _appDbContext;
        protected readonly UserManager<ApplicationUser> _userManager;
        protected readonly IHttpContextAccessor _httpContextAccessor;
        protected readonly IWebHostEnvironment _env;
        protected readonly IApiRepository _repository;

        protected BaseController(IServiceProvider provider)
        {
            _provider = provider;
            _appDbContext = provider.GetRequiredService<AppDbContext>();
            _userManager = provider.GetRequiredService<UserManager<ApplicationUser>>();
            _httpContextAccessor = provider.GetRequiredService<IHttpContextAccessor>();
            _env = provider.GetRequiredService<IWebHostEnvironment>();
            _repository = provider.GetRequiredService<IApiRepository>();
        }

        protected Guid? UserId => Guid.TryParse(User?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

        protected string RequestLang => HttpContext?.Request?.Headers["Accept-Language"].ToString()?.ToLower() ?? "en";

        protected async Task<ApplicationUser> GetLoggedInUserAsync()
        {
            if (UserId == null) return null;
            return await _appDbContext.Users.Include(u => u.UserRoles).ThenInclude(r => r.Role).FirstOrDefaultAsync(u => u.Id == UserId);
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

        protected async Task LoadEntityTranslations<TItem>(TItem item) where TItem : Entity<TItem>
        {
            if (item == null)
                return;

            var entityId = item.Id;
            var values = await _appDbContext.EntityValues.Include(v => v.EntityPropertyDefinition).Where(v => entityId == v.EntityId).ToListAsync();

            var grouped = values.GroupBy(v => v.EntityId).ToDictionary(
                    g => g.Key,
                    g => g.GroupBy(v => v.EntityPropertyDefinition.PropertyName)
                        .ToDictionary(
                            p => p.Key,
                            p => p.ToDictionary(x => x.LanguageId, x => x.Value)
                        )
                );

            if (grouped.TryGetValue(item.Id, out var dict)) { item.Translations = dict; }
        }

        protected async Task<Guid?> GetLangId()
        {
            string langCode = RequestLang ?? "en";
            var lang = await _appDbContext.Languages.Where(l => l.Code.ToLower() == langCode).FirstOrDefaultAsync();
            return lang?.Id;
        }
    }
}
