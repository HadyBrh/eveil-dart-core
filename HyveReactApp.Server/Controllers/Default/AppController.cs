using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AppController : ControllerBase
    {
        protected readonly IApiRepository _repository;
        protected readonly UserManager<ApplicationUser> _userManager;
        protected readonly IHttpContextAccessor _httpContextAccessor;
        protected readonly AppDbContext _appDbContext;

        public AppController(
            IApiRepository repository,
            UserManager<ApplicationUser> userManager,
            IHttpContextAccessor httpContextAccessor,
            AppDbContext appDbContext)
        {
            _repository = repository;
            _userManager = userManager;
            _httpContextAccessor = httpContextAccessor;
            _appDbContext = appDbContext;
        }

        static SemaphoreSlim GetSettingLock = new SemaphoreSlim(1, 1);
        [HttpPost("GetSetting")]
        [AllowAnonymous]
        public async Task<IActionResult> GetSetting()
        {
            await GetSettingLock.WaitAsync();
            try
            {
                var settings = await _repository.FindAsync<Setting>(u => !u.IsDeleted && !u.IsDisabled);
                if(settings == null) { return BadRequest("Settings not found."); }
                SettingObjectOutput output = new SettingObjectOutput();
                return Ok(new { settings = output.Web(settings) });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetSettingLock.Release();
            }
        }

        static SemaphoreSlim GetLanguagesLock = new SemaphoreSlim(1, 1);
        [HttpPost("GetLanguages")]
        [AllowAnonymous]
        public async Task<IActionResult> GetLanguages()
        {
            await GetLanguagesLock.WaitAsync();
            try
            {
                var languages = await _appDbContext.Languages.Where(u => !u.IsDeleted && !u.IsDisabled).ToListAsync();
                return Ok(languages);
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetLanguagesLock.Release();
            }
        }

    }
}
