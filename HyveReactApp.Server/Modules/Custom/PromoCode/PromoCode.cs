using HyveReactApp.Enums;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // A discount code shoppers type at checkout (e.g. "SUMMER10").
    // "Active / inactive" uses Hyve's built-in IsDisabled (the toggle in the admin table).
    public class PromoCode : Entity<PromoCode>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(50)]
        public string Code { get; set; }               // always stored UPPER-CASE

        public DiscountType DiscountType { get; set; }

        [Precision(18, 2)]                              // money: 18 digits, 2 after the dot
        public decimal Value { get; set; }

        // DateOnly = a calendar day with no time. Both days are included:
        // StartsAt 2026-12-01, ExpiresAt 2026-12-31 → valid the whole of December.
        public DateOnly StartsAt { get; set; }
        public DateOnly ExpiresAt { get; set; }

        // "Active" / "Scheduled" / "Expired" / "Disabled" — calculated, not stored.
        public string GetStatus()
        {
            if (IsDisabled) return "Disabled";
            var today = DateOnly.FromDateTime(DateTimeUtility.SiteToday());
            if (today < StartsAt) return "Scheduled";
            if (today > ExpiresAt) return "Expired";
            return "Active";
        }

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Code;

        public override void SetId() => throw new NotImplementedException();

        public override void Update(PromoCode item)
        {
            Code = item.Code;
            DiscountType = item.DiscountType;
            Value = item.Value;
            StartsAt = item.StartsAt;
            ExpiresAt = item.ExpiresAt;
            DateUpdated = DateTime.UtcNow;
        }
    }
}
