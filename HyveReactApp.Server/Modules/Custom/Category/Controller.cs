using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace HyveReactApp.Modules
{
    // API address: /api/Category/...
    // AbstractController already does the real work (save, list, delete...);
    // here we only choose who may call each action and add our own checks.
    [Route("api/[controller]")]
    [ApiController]
    public class CategoryController : AbstractController<Category>
    {
        public CategoryController(IServiceProvider provider) : base(provider) { }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Category model)
        {
            var errors = await Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            return await base.Add(model);
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Category model)
        {
            var errors = await Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            return await base.Update(model);
        }

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Category> paging) => await base.GetPaged(paging);

        [HttpPost("Delete")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Delete([FromBody] Category model) => await base.Delete(model);

        [HttpPost("Restore")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Restore([FromBody] Category model) => await base.Restore(model);

        [HttpPost("EnableDisable")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> EnableDisable([FromBody] Category model) => await base.EnableDisable(model);

        // Server-side checks. The browser checks too, but never trust only the browser.
        private async Task<FieldErrors> Validate(Category model)
        {
            var errors = new FieldErrors();
            if (model == null) { errors.Add("name", "Missing data."); return errors; }

            model.Name = model.Name?.Trim();
            model.NameAr = string.IsNullOrWhiteSpace(model.NameAr) ? null : model.NameAr.Trim();
            if (model.NameAr?.Length > 200) errors.Add("nameAr", "200 characters at most.");
            // Empty slug → build it from the name: "Wall Art!" → "wall-art"
            model.Slug = string.IsNullOrWhiteSpace(model.Slug) ? Slugify(model.Name) : model.Slug.Trim().ToLowerInvariant();

            if (string.IsNullOrWhiteSpace(model.Name)) errors.Add("name", "Name is required.");

            if (string.IsNullOrWhiteSpace(model.Slug))
                errors.Add("slug", "Slug is required.");
            else if (!Regex.IsMatch(model.Slug, "^[a-z0-9-]+$"))
                errors.Add("slug", "Slug must be lowercase letters, numbers, and hyphens only.");
            else if (await _appDbContext.Categories.AnyAsync(c => c.Slug == model.Slug && c.Id != model.Id && !c.IsDeleted))
                errors.Add("slug", "Another category already uses this slug.");

            return errors;
        }

        private static string Slugify(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return "";
            var s = Regex.Replace(text.Trim().ToLowerInvariant(), "[^a-z0-9]+", "-");
            return s.Trim('-');
        }
    }
}
