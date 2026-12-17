using HyveReactApp.Controllers;
using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace HyveReactApp.Modules
{
    // API address: /api/PromoCode/...
    [Route("api/[controller]")]
    [ApiController]
    public class PromoCodeController : AbstractController<PromoCode>
    {
        public PromoCodeController(IServiceProvider provider) : base(provider) { }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] PromoCode model)
        {
            var errors = await Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            return await base.Add(model);
        }

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] PromoCode model)
        {
            var errors = await Validate(model);
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));
            return await base.Update(model);
        }

        // Our own list query (instead of the shared one), because the shared search only looks
        // at a "Name" column — promo codes have a "Code" instead.
        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<PromoCode> paging)
        {
            try
            {
                var query = _appDbContext.PromoCodes.AsQueryable();

                // Deleted codes are only visible to the SuperUser (so they can be restored).
                if (!User.IsInRole("SuperUser")) query = query.Where(p => !p.IsDeleted);

                if (!string.IsNullOrWhiteSpace(paging.Search))
                {
                    var search = paging.Search.Trim().ToUpperInvariant();
                    query = query.Where(p => p.Code.Contains(search));
                }

                var total = await query.CountAsync();
                var items = await query
                    .OrderByDescending(p => p.DateCreated)
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .ToListAsync();

                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    TotalCount = total,
                    Items = new PromoCodeObjectOutput().Web(items),
                });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
        }

        [HttpPost("Delete")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Delete([FromBody] PromoCode model) => await base.Delete(model);

        [HttpPost("Restore")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Restore([FromBody] PromoCode model) => await base.Restore(model);

        [HttpPost("EnableDisable")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> EnableDisable([FromBody] PromoCode model) => await base.EnableDisable(model);

        private async Task<FieldErrors> Validate(PromoCode model)
        {
            var errors = new FieldErrors();
            if (model == null) { errors.Add("code", "Missing data."); return errors; }

            model.Code = model.Code?.Trim().ToUpperInvariant();

            if (string.IsNullOrWhiteSpace(model.Code))
                errors.Add("code", "Code is required.");
            else if (!Regex.IsMatch(model.Code, "^[A-Z0-9_-]{2,50}$"))
                errors.Add("code", "Use 2–50 letters, numbers, - or _ (no spaces).");
            else if (await _appDbContext.PromoCodes.AnyAsync(p => p.Code == model.Code && p.Id != model.Id && !p.IsDeleted))
                errors.Add("code", "This code already exists.");

            if (!Enum.IsDefined(model.DiscountType))
                errors.Add("discountType", "Choose a discount type.");

            if (model.Value <= 0)
                errors.Add("value", "Enter a value greater than 0.");
            else if (model.DiscountType == DiscountType.Percentage && model.Value > 100)
                errors.Add("value", "A percentage discount can't be more than 100.");

            // DateOnly's empty value is 0001-01-01 — that means "not filled in".
            if (model.StartsAt == default) errors.Add("startsAt", "Start date is required.");
            if (model.ExpiresAt == default) errors.Add("expiresAt", "Expiration date is required.");
            else if (model.StartsAt != default && model.ExpiresAt < model.StartsAt)
                errors.Add("expiresAt", "Expiration date must be on or after the start date.");

            return errors;
        }
    }
}
