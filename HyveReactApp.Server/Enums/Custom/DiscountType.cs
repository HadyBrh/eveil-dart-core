using System.Text.Json.Serialization;

namespace HyveReactApp.Enums
{
    // How a promo code reduces the price.
    // JsonStringEnumConverter: the browser sends/receives "Percentage" / "Fixed" (readable)
    // instead of 0 / 1. In the database it is still stored as a number.
    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum DiscountType
    {
        Percentage = 0,   // Value = 10  → 10% off the subtotal
        Fixed = 1,        // Value = 5   → 5.00 off (never more than the subtotal)
    }
}
