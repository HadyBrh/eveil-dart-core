using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    // API address: /api/ProductReview/...  (admin only)
    //
    //   GetPaged       → the list, newest first; filter by "waiting" / "shown" / product / stars
    //   EnableDisable  → the "Shown on the shop" switch (approve / hide)
    //   Delete         → removes the review and its photo for good
    //
    // Customers send reviews through /api/Store/Review (see StoreController).
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser,Admin")]
    public class ProductReviewController : AbstractController<ProductReview>
    {
        public ProductReviewController(IServiceProvider provider) : base(provider) { }

        public class ReviewPaging : PagingModel<ProductReview>
        {
            public string Status { get; set; }         // "waiting" | "shown" | null = all
            public int? Rating { get; set; }
        }

        [HttpPost("GetPaged")]
        public async Task<IActionResult> GetPaged([FromBody] ReviewPaging paging)
        {
            try
            {
                var query = _appDbContext.ProductReviews.Where(r => !r.IsDeleted);
                if (paging.Status == "waiting") query = query.Where(r => r.IsDisabled);
                if (paging.Status == "shown") query = query.Where(r => !r.IsDisabled);
                if (paging.Rating is int stars) query = query.Where(r => r.Rating == stars);
                if (!string.IsNullOrWhiteSpace(paging.Search))
                {
                    var s = paging.Search.Trim();
                    query = query.Where(r => r.Name.Contains(s) || r.Text.Contains(s) || r.Product.Name.Contains(s));
                }

                var total = await query.CountAsync();
                var rows = await query
                    .OrderByDescending(r => r.DateCreated)
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .Select(r => new
                    {
                        r.Id, r.Name, r.Rating, r.Text, r.PhotoUrl, r.VerifiedBuyer, r.DateCreated, r.IsDeleted, r.IsDisabled,
                        ProductName = r.Product.Name, ProductSlug = r.Product.Slug,
                    })
                    .ToListAsync();

                var waiting = await _appDbContext.ProductReviews.CountAsync(r => !r.IsDeleted && r.IsDisabled);

                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    TotalCount = total,
                    Waiting = waiting,
                    Items = rows.Select(r => new
                    {
                        r.Id, r.Name, r.Rating, r.Text, r.PhotoUrl, r.VerifiedBuyer, r.ProductName, r.ProductSlug,
                        r.IsDeleted, r.IsDisabled,
                        DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(r.DateCreated, "yyyy-MM-dd hh:mm tt"),
                    }),
                });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] ProductReview model) => await base.EnableDisable(model);

        // For good: the row and its photo. (A deleted review can't come back.)
        [HttpPost("Delete")]
        public override async Task<IActionResult> Delete([FromBody] ProductReview model)
        {
            var row = await _appDbContext.ProductReviews.FirstOrDefaultAsync(r => r.Id == model.Id);
            if (row == null) return NotFound();
            _appDbContext.ProductReviews.Remove(row);
            await _appDbContext.SaveChangesAsync();
            DeletePhoto(_env, row.PhotoUrl);
            return Ok();
        }

        // "/uploads/reviews/x.webp" → removes x.webp and x-sm.webp
        public static void DeletePhoto(IWebHostEnvironment env, string url)
        {
            if (string.IsNullOrEmpty(url) || !url.StartsWith("/uploads/reviews/")) return;
            var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
            var name = Path.GetFileName(url);
            foreach (var file in new[] { name, ImageOptimizer.SmallName(name) })
            {
                try { System.IO.File.Delete(Path.Combine(webRoot, "uploads", "reviews", file)); }
                catch (IOException) { /* already gone */ }
            }
        }
    }
}
