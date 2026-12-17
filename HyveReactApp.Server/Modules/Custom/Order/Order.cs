using HyveReactApp.Enums;
using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    // An order placed by a shopper. Created by the shop's checkout (Phase 6);
    // the admin only changes its status, payment status and private notes.
    //
    // Important idea — a "snapshot": the order copies the customer's details, product names
    // and prices AT THE MOMENT OF BUYING. If you later rename a product or change its price,
    // old orders still show exactly what the customer paid for.
    [Index(nameof(OrderNumber), IsUnique = true)]
    [Index(nameof(Status))]
    [Index(nameof(CustomerPhone))]
    public class Order : Entity<Order>
    {
        [Key]
        public override Guid Id { get; set; }

        // 1001, 1002, 1003... given by the database (see AppDbContext), shown to customers.
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int OrderNumber { get; set; }

        public Guid? UserId { get; set; }                 // the signed-in customer (if any)

        [MaxLength(200)] public string CustomerName { get; set; }
        [MaxLength(50)] public string CustomerPhone { get; set; }
        [MaxLength(256)] public string CustomerEmail { get; set; }

        [MaxLength(200)] public string DeliveryArea { get; set; }
        public string DeliveryAddress { get; set; }
        public string DeliveryNotes { get; set; }

        [Precision(18, 2)] public decimal Subtotal { get; set; }
        [Precision(18, 2)] public decimal DeliveryFee { get; set; }
        [Precision(18, 2)] public decimal Discount { get; set; }
        [Precision(18, 2)] public decimal Total { get; set; }
        [MaxLength(50)] public string PromoCode { get; set; }
        [MaxLength(3)] public string Currency { get; set; } = "USD";

        public PaymentMethod PaymentMethod { get; set; }
        public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Unpaid;
        public OrderStatus Status { get; set; } = OrderStatus.Pending;

        public OrderChannel Channel { get; set; } = OrderChannel.Website;
        [MaxLength(200)] public string CreatedBy { get; set; }   // staff member who added it by hand (null = the customer)

        public string InternalNotes { get; set; }         // staff only, never shown to the customer

        public virtual List<OrderItem> Items { get; set; } = new();

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => $"#{OrderNumber}";

        public override void SetId() => throw new NotImplementedException();

        // The admin can only change these 3 things — never prices, items or the customer.
        public override void Update(Order item)
        {
            Status = item.Status;
            PaymentStatus = item.PaymentStatus;
            InternalNotes = string.IsNullOrWhiteSpace(item.InternalNotes) ? null : item.InternalNotes.Trim();
            DateUpdated = DateTime.UtcNow;
        }
    }

    public class OrderItem
    {
        [Key]
        public Guid Id { get; set; }
        public Guid OrderId { get; set; }

        // Link to the product (empty if the product is ever removed for good).
        public Guid? ProductId { get; set; }
        public virtual Product Product { get; set; }
        public Guid? VariantId { get; set; }              // which option (to put stock back if cancelled)

        // Snapshot of what was bought:
        [MaxLength(200)] public string ProductName { get; set; }
        [MaxLength(200)] public string ProductSlug { get; set; }
        [MaxLength(100)] public string VariantLabel { get; set; }
        [MaxLength(100)] public string ColorLabel { get; set; }

        [Precision(18, 2)] public decimal UnitPrice { get; set; }
        public int Quantity { get; set; }
        [Precision(18, 2)] public decimal LineTotal { get; set; }
    }
}
