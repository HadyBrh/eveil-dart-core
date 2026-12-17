using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class OrderObjectOutput : AbstractObjectOutput<Order>
    {
        public override List<object> Web(List<Order> items) => items?.Select(Web).ToList();

        // Admin: everything, including the private notes
        public override object Web(Order item) => item == null ? null : new
        {
            item.Id,
            item.OrderNumber,
            item.CustomerName,
            item.CustomerPhone,
            item.CustomerEmail,
            item.DeliveryArea,
            item.DeliveryAddress,
            item.DeliveryNotes,
            item.Subtotal,
            item.DeliveryFee,
            item.Discount,
            item.Total,
            item.PromoCode,
            item.Currency,
            item.PaymentMethod,
            item.PaymentStatus,
            item.Status,
            item.InternalNotes,
            item.Channel,
            item.CreatedBy,
            ItemCount = item.Items?.Sum(i => i.Quantity) ?? 0,
            Items = Lines(item),
            DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
        };

        public override List<object> Mobile(List<Order> items) => items?.Select(Mobile).ToList();

        // Customer ("my orders" / track order): same minus the staff notes
        public override object Mobile(Order item) => item == null ? null : new
        {
            item.OrderNumber,
            item.CustomerName,
            item.DeliveryArea,
            item.DeliveryAddress,
            item.Subtotal,
            item.DeliveryFee,
            item.Discount,
            item.Total,
            item.PromoCode,
            item.Currency,
            item.PaymentMethod,
            item.PaymentStatus,
            item.Status,
            Items = Lines(item),
            DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
        };

        private static object Lines(Order item) => item.Items?.Select(i => new
        {
            i.ProductId,
            i.ProductName,
            i.ProductSlug,
            i.VariantLabel,
            i.ColorLabel,
            i.UnitPrice,
            i.Quantity,
            i.LineTotal,
        });
    }
}
