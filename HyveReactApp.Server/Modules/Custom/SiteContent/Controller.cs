using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    // API address: /api/SiteContent/...  (admin only — the shop reads it from /api/Store/Content)
    //
    //   GET  Get          → the current texts (or the defaults if never saved)
    //   POST Save         → save all texts at once
    //   POST UploadImage  → save a picture in wwwroot/uploads/site and return its address
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser,Admin")]
    public class SiteContentController : BaseController
    {
        private const string UploadFolder = "uploads/site";

        public SiteContentController(IServiceProvider provider) : base(provider) { }

        // The single row, or null when the admin never saved.
        public static Task<SiteContent> LoadAsync(Models.AppDbContext db) =>
            db.SiteContents.Where(c => !c.IsDeleted).OrderBy(c => c.DateCreated).FirstOrDefaultAsync();

        [HttpGet("Get")]
        public async Task<IActionResult> Get()
        {
            var content = await LoadAsync(_appDbContext) ?? SiteContent.Defaults();
            return Ok(content.ToPublic());
        }

        [HttpPost("Save")]
        public async Task<IActionResult> Save([FromBody] SiteContent model)
        {
            if (model == null) return BadRequest(new { message = "Missing data." });

            var errors = Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));

            var existing = await LoadAsync(_appDbContext);
            if (existing == null)
            {
                var row = SiteContent.Defaults();
                row.Initialize();
                row.Update(model);
                _appDbContext.SiteContents.Add(row);
            }
            else
            {
                existing.Update(model);
            }

            await _appDbContext.SaveChangesAsync();
            return Ok(new { message = "Saved." });
        }

        [HttpPost("UploadImage")]
        [RequestSizeLimit(UploadSafety.MaxBytes + 1024 * 1024)]
        public async Task<IActionResult> UploadImage(IFormFile file)
        {
            try
            {
                var webRoot = _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");
                // checks type + size, picks a safe name, shrinks it to WebP (see ImageOptimizer.cs)
                var fileName = await ImageOptimizer.SaveAsync(file, Path.Combine(webRoot, "uploads", "site"));

                return Ok(new { url = $"/{UploadFolder}/{fileName}" });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        private static FieldErrors Validate(SiteContent m)
        {
            var errors = new FieldErrors();

            // Tidy every text (English and Arabic): trim spaces, empty → null, and check its length
            static string Clean(string s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
            foreach (var (name, max) in SiteContent.TextFields)
            {
                foreach (var prop in new[] { name, name + "Ar" })
                {
                    var p = typeof(SiteContent).GetProperty(prop);
                    var value = Clean((string)p.GetValue(m));
                    p.SetValue(m, value);
                    if (value?.Length > max) errors.Add(char.ToLowerInvariant(prop[0]) + prop[1..], $"At most {max} characters.");
                }
            }
            m.HeroImageUrl = Clean(m.HeroImageUrl); m.StoryImageUrl = Clean(m.StoryImageUrl); m.AboutImageUrl = Clean(m.AboutImageUrl);

            if (m.HeroTitle == null) errors.Add("heroTitle", "The headline is required.");
            if (m.HeroButtonText == null) errors.Add("heroButtonText", "The button text is required.");

            // Pictures: our own uploads or an https:// address only
            static bool SafeUrl(string u) => u == null || u.StartsWith("/uploads/") || u.StartsWith("https://");
            if (!SafeUrl(m.HeroImageUrl)) errors.Add("heroImageUrl", "Upload a picture or use an https:// address.");
            if (!SafeUrl(m.StoryImageUrl)) errors.Add("storyImageUrl", "Upload a picture or use an https:// address.");
            if (!SafeUrl(m.AboutImageUrl)) errors.Add("aboutImageUrl", "Upload a picture or use an https:// address.");

            void Max(string field, string value, int max) { if (value?.Length > max) errors.Add(field, $"At most {max} characters."); }
            Max("heroImageUrl", m.HeroImageUrl, 500); Max("storyImageUrl", m.StoryImageUrl, 500); Max("aboutImageUrl", m.AboutImageUrl, 500);

            return errors;
        }
    }
}
