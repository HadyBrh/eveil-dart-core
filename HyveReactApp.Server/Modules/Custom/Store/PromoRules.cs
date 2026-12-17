using HyveReactApp.Enums;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    // The promo-code rules in ONE place, used by both "Apply" (cart preview) and
    // "Place order" (the real calculation) — so the two can never disagree.
    public static class PromoRules
    {
        public record Result(bool Valid, string Code, decimal Discount, string Message);

        public static async Task<Result> CheckAsync(AppDbContext db, string rawCode, decimal subtotal)
        {
            var code = rawCode?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(code)) return Invalid("Enter a promo code.");

            var promo = await db.PromoCodes.FirstOrDefaultAsync(p => p.Code == code && !p.IsDeleted);
            if (promo == null || promo.IsDisabled) return Invalid("That promo code isn't valid.");

            var today = DateOnly.FromDateTime(DateTimeUtility.SiteToday());
            if (today < promo.StartsAt) return Invalid("That promo code isn't active yet.");
            if (today > promo.ExpiresAt) return Invalid("That promo code has expired.");

            var discount = promo.DiscountType == DiscountType.Percentage
                ? Math.Round(subtotal * promo.Value / 100m, 2, MidpointRounding.AwayFromZero)
                : Math.Min(promo.Value, subtotal);              // a fixed discount never goes below 0

            return new Result(true, promo.Code, discount, null);
        }

        private static Result Invalid(string message) => new(false, null, 0, message);
    }
}
