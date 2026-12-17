using System.Text.Json.Serialization;

namespace HyveReactApp.Enums
{
    // Where the order is in its life. Moves forward step by step (or to Cancelled).
    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum OrderStatus
    {
        Pending = 0,      // "Order received" — just placed, nobody has looked at it yet
        Confirmed = 1,
        Preparing = 2,
        Shipped = 3,      // "Out for delivery"
        Delivered = 4,
        Cancelled = 5,
    }

    // Where the order came from. Website = the shop's checkout; the others are added by staff.
    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum OrderChannel
    {
        Website = 0,
        WhatsApp = 1,
        Instagram = 2,
        InPerson = 3,
        Phone = 4,
        Other = 5,
    }

    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum PaymentMethod
    {
        CashOnDelivery = 0,
        Whish = 1,
        Omt = 2,
        BankTransfer = 3,
        Card = 4,
    }

    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum PaymentStatus
    {
        Unpaid = 0,
        AwaitingConfirmation = 1,
        Paid = 2,
        Refunded = 3,
    }
}
