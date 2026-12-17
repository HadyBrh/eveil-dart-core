using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    // API address: /api/NewsletterSubscriber/...  (admin: list + delete)
    // Shoppers sign up through /api/Store/Subscribe.
    [Route("api/[controller]")]
    [ApiController]
    public class NewsletterSubscriberController : AbstractController<NewsletterSubscriber>
    {
        public NewsletterSubscriberController(IServiceProvider provider) : base(provider) { }

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<NewsletterSubscriber> paging)
        {
            try
            {
                var query = _appDbContext.NewsletterSubscribers.Where(s => !s.IsDeleted);
                if (!string.IsNullOrWhiteSpace(paging.Search))
                {
                    var s = paging.Search.Trim().ToLowerInvariant();
                    query = query.Where(x => x.Email.Contains(s));
                }

                var total = await query.CountAsync();
                var items = await query
                    .OrderByDescending(x => x.DateCreated)            // newest first
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .Select(x => new { x.Id, x.Email, x.DateCreated, x.IsDeleted, x.IsDisabled })
                    .ToListAsync();

                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    TotalCount = total,
                    Items = items.Select(x => new { x.Id, x.Email, DateCreated = x.DateCreated.ToString("yyyy-MM-dd HH:mm"), x.IsDeleted, x.IsDisabled }),
                });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        // Removes the e-mail for good, so the person can sign up again later if they want.
        [HttpPost("Delete")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Delete([FromBody] NewsletterSubscriber model)
        {
            var row = await _appDbContext.NewsletterSubscribers.FirstOrDefaultAsync(s => s.Id == model.Id);
            if (row == null) return NotFound();
            _appDbContext.NewsletterSubscribers.Remove(row);
            await _appDbContext.SaveChangesAsync();
            return Ok();
        }
    }
}
