using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class PromoCodeObjectOutput : AbstractObjectOutput<PromoCode>
    {
        public override List<object> Web(List<PromoCode> items) => items?.Select(Web).ToList();

        public override object Web(PromoCode item) => item == null ? null : new
        {
            item.Id,
            item.Code,
            item.DiscountType,
            item.Value,
            StartsAt = item.StartsAt.ToString("yyyy-MM-dd"),
            ExpiresAt = item.ExpiresAt.ToString("yyyy-MM-dd"),
            Status = item.GetStatus(),
            item.IsDeleted,
            item.IsDisabled,
            DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
        };

        // Shoppers never get a list of promo codes (that would leak them),
        // so there is no public version — checkout will only answer "valid / not valid".
        public override List<object> Mobile(List<PromoCode> items) => null;

        public override object Mobile(PromoCode item) => null;
    }
}
