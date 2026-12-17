using HyveReactApp.Controllers;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace HyveReactApp.Modules
{
    // API address: /api/InstagramPost/...  (admin only — the shop reads /api/Store/Instagram)
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser,Admin")]
    public class InstagramPostController : AbstractController<InstagramPost>
    {
        public InstagramPostController(IServiceProvider provider) : base(provider) { }

        [HttpPost("UploadImage")]
        [RequestSizeLimit(UploadSafety.MaxBytes + 1024 * 1024)]
        public async Task<IActionResult> UploadImage(IFormFile file)
        {
            try
            {
                var webRoot = _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");
                var fileName = await ImageOptimizer.SaveAsync(file, Path.Combine(webRoot, "uploads", "instagram"));
                return Ok(new { url = $"/uploads/instagram/{fileName}" });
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

        [HttpPost("GetPaged")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<InstagramPost> paging)
        {
            try
            {
                var query = _appDbContext.InstagramPosts.Where(p => !p.IsDeleted);
                var total = await query.CountAsync();
                var rows = await query
                    .OrderBy(p => p.SortOrder).ThenByDescending(p => p.DateCreated)
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .ToListAsync();
                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    TotalCount = total,
                    Items = rows.Select(p => new { p.Id, p.ImageUrl, p.PostUrl, p.Caption, p.SortOrder, p.IsDeleted, p.IsDisabled }),
                });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        [HttpPost("Add")]
        public override async Task<IActionResult> Add([FromBody] InstagramPost model)
        {
            var errors = Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            model.Initialize();
            _appDbContext.InstagramPosts.Add(model);
            await _appDbContext.SaveChangesAsync();
            return Ok(new { model.Id });
        }

        [HttpPost("Update")]
        public override async Task<IActionResult> Update([FromBody] InstagramPost model)
        {
            var existing = await _appDbContext.InstagramPosts.FirstOrDefaultAsync(p => p.Id == model.Id);
            if (existing == null) return NotFound();
            var errors = Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            existing.Update(model);
            await _appDbContext.SaveChangesAsync();
            return Ok();
        }

        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] InstagramPost model) => await base.EnableDisable(model);

        // For good (the photo file is tidied up by the daily clean-up).
        [HttpPost("Delete")]
        public override async Task<IActionResult> Delete([FromBody] InstagramPost model)
        {
            var row = await _appDbContext.InstagramPosts.FirstOrDefaultAsync(p => p.Id == model.Id);
            if (row == null) return NotFound();
            _appDbContext.InstagramPosts.Remove(row);
            await _appDbContext.SaveChangesAsync();
            return Ok();
        }

        private static FieldErrors Validate(InstagramPost m)
        {
            var errors = new FieldErrors();
            if (m == null) { errors.Add("imageUrl", "Missing data."); return errors; }
            m.PostUrl = m.PostUrl?.Trim();
            m.Caption = string.IsNullOrWhiteSpace(m.Caption) ? null : m.Caption.Trim();

            if (string.IsNullOrWhiteSpace(m.ImageUrl) || !Regex.IsMatch(m.ImageUrl, @"^/uploads/instagram/[a-f0-9]{32}\.[a-z]+$"))
                errors.Add("imageUrl", "Upload the post's photo.");
            if (string.IsNullOrWhiteSpace(m.PostUrl) || !Regex.IsMatch(m.PostUrl, @"^https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&%-]+$") || m.PostUrl.Length > 500)
                errors.Add("postUrl", "Paste the post's link, e.g. https://www.instagram.com/p/…");
            if (m.Caption?.Length > 300) errors.Add("caption", "300 characters at most.");
            if (m.SortOrder < 0 || m.SortOrder > 1000) errors.Add("sortOrder", "Enter a number between 0 and 1000.");
            return errors;
        }
    }
}
