using HyveReactApp.Controllers;
using HyveReactApp.Enums;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    // API address: /api/Order/...   (admin side only)
    //
    // There is NO Add / Delete / EnableDisable here on purpose:
    //   - orders are created by customers at checkout (Phase 6, a separate shop controller)
    //   - orders are never deleted; you set them to "Cancelled" instead, so the history stays.
    [Route("api/[controller]")]
    [ApiController]
    public class OrderController : AbstractController<Order>
    {
        public OrderController(IServiceProvider provider) : base(provider) { }

        // Search by order number, customer name or phone; optional status filter.
        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Order> paging)
        {
            try
            {
                var query = _appDbContext.Orders.Include(o => o.Items).AsQueryable();

                if (!string.IsNullOrWhiteSpace(paging.Search))
                {
                    var s = paging.Search.Trim().TrimStart('#');
                    query = int.TryParse(s, out var number)
                        ? query.Where(o => o.OrderNumber == number || o.CustomerPhone.Contains(s))
                        : query.Where(o => o.CustomerName.Contains(s) || o.CustomerPhone.Contains(s) || o.CustomerEmail.Contains(s));
                }

                if (paging.FilterColumn == "Status" && Enum.TryParse<OrderStatus>(paging.FilterValue, out var status))
                    query = query.Where(o => o.Status == status);

                var total = await query.CountAsync();
                var items = await query
                    .OrderByDescending(o => o.DateCreated)            // newest orders first
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .ToListAsync();

                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    TotalCount = total,
                    Items = new OrderObjectOutput().Web(items),
                });
            }
            catch (Exception ex)
            {
                return BadRequest(SafeError.Of(ex));
            }
        }

        // Counts for the tiles above the table: how many orders are in each status.
        [HttpGet("GetStats")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> GetStats()
        {
            var counts = await _appDbContext.Orders
                .GroupBy(o => o.Status)
                .Select(g => new { Status = g.Key, Count = g.Count() })
                .ToListAsync();

            return Ok(Enum.GetValues<OrderStatus>().ToDictionary(
                s => s.ToString(),
                s => counts.FirstOrDefault(c => c.Status == s)?.Count ?? 0));
        }

        // Admin changes status / payment status / notes. Order.Update() copies only those 3.
        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Order model)
        {
            if (model == null || !Enum.IsDefined(model.Status) || !Enum.IsDefined(model.PaymentStatus))
                return BadRequest(new { message = "Choose a valid status." });

            // Status before the change → e-mail the customer only when it BECOMES Shipped
            // (saving the order again while it's already Shipped doesn't send it twice).
            var before = await _appDbContext.Orders.AsNoTracking()
                .Where(o => o.Id == model.Id).Select(o => (OrderStatus?)o.Status).FirstOrDefaultAsync();

            var result = await base.Update(model);

            // Counted stock: a cancelled order puts its pieces back; un-cancelling takes them again.
            var saved = result is OkObjectResult or OkResult;
            if (saved && before is OrderStatus was && (was == OrderStatus.Cancelled) != (model.Status == OrderStatus.Cancelled))
            {
                var order = await _appDbContext.Orders.AsNoTracking().Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == model.Id);
                if (order != null)
                {
                    var lines = await Stock.LinesOf(_appDbContext, order);
                    if (model.Status == OrderStatus.Cancelled) await Stock.Return(_appDbContext, lines);
                    else
                    {
                        var (_, lowNow) = await Stock.Take(_appDbContext, lines, strict: false);
                        if (lowNow.Count > 0) OrderEmails.LowStock(lowNow);
                    }
                }
            }

            if (saved && before != OrderStatus.Shipped && model.Status == OrderStatus.Shipped)
            {
                var order = await _appDbContext.Orders.AsNoTracking().Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == model.Id);
                if (order != null) OrderEmails.OrderShipped(order);
            }
            return result;
        }

        // ---------------------------------------------------------------- manual orders
        // Orders taken by staff (WhatsApp, Instagram, in person, phone…).
        // Differences from the shop's checkout:
        //   - out-of-stock pieces are allowed (everything is handmade to order anyway)
        //   - a line can be a custom piece that isn't in the catalog (name + price typed by hand)
        //   - staff may change a line's price, the delivery fee, and give an extra discount

        private ShopOptions Shop => HttpContext.RequestServices.GetRequiredService<Microsoft.Extensions.Options.IOptions<ShopOptions>>().Value;

        // GET /api/Order/NewOrderData → products (with options and colors) + delivery settings for the form
        [HttpGet("NewOrderData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> NewOrderData()
        {
            var products = await _appDbContext.Products
                .Where(p => !p.IsDeleted)
                .Include(p => p.Variants)
                .Include(p => p.ColorOptions).ThenInclude(c => c.Color)
                .Include(p => p.Images)
                .AsSplitQuery()
                .OrderBy(p => p.Name)
                .ToListAsync();

            return Ok(new
            {
                Products = products.Select(p => new
                {
                    p.Id,
                    p.Name,
                    p.Price,
                    p.InStock,
                    Hidden = p.IsDisabled,
                    Left = p.TrackStock && p.Variants.Count == 0 ? p.StockQuantity : (int?)null,
                    Image = p.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault(),
                    Variants = p.Variants.OrderBy(v => v.SortOrder).Select(v => new { v.Id, v.Label, v.InStock, Left = p.TrackStock ? v.StockQuantity : (int?)null }),
                    Colors = p.ColorOptions.Where(c => c.Color != null && !c.Color.IsDeleted)
                        .Select(c => new { c.ColorId, c.Color.Name, c.Color.Hex, c.InStock }),
                }),
                Shop.DeliveryFee,
                Shop.FreeDeliveryFrom,
            });
        }

        public class ManualOrderLine
        {
            public Guid? ProductId { get; set; }          // null = custom piece
            public Guid? VariantId { get; set; }
            public Guid? ColorId { get; set; }
            public string CustomName { get; set; }        // custom piece only
            public decimal? UnitPrice { get; set; }       // empty = the product's price
            public int Quantity { get; set; }
        }

        public class ManualOrderRequest
        {
            public string CustomerName { get; set; }
            public string CustomerPhone { get; set; }
            public string CustomerEmail { get; set; }
            public string DeliveryArea { get; set; }
            public string DeliveryAddress { get; set; }
            public string DeliveryNotes { get; set; }
            public OrderChannel Channel { get; set; } = OrderChannel.WhatsApp;
            public PaymentMethod PaymentMethod { get; set; }
            public PaymentStatus PaymentStatus { get; set; }
            public OrderStatus Status { get; set; } = OrderStatus.Confirmed;
            public string PromoCode { get; set; }
            public decimal? ExtraDiscount { get; set; }
            public decimal? DeliveryFee { get; set; }     // empty = the usual fee (appsettings → Shop)
            public string InternalNotes { get; set; }
            public bool NotifyCustomer { get; set; }
            public List<ManualOrderLine> Items { get; set; }
        }

        // POST /api/Order/AddManual → { orderNumber, total }
        [HttpPost("AddManual")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> AddManual([FromBody] ManualOrderRequest body)
        {
            const int maxQuantity = 999;
            if (body == null) return BadRequest(new { message = "Missing data." });
            body.Items ??= new();

            // 1. Check the form
            var errors = new HyveReactApp.Helpers.FieldErrors();
            if (string.IsNullOrWhiteSpace(body.CustomerName)) errors.Add("customerName", "Name is required.");
            var phoneDigits = new string((body.CustomerPhone ?? "").Where(char.IsDigit).ToArray());
            if (phoneDigits.Length < 7 || phoneDigits.Length > 15) errors.Add("customerPhone", "Enter a valid phone number.");
            var email = string.IsNullOrWhiteSpace(body.CustomerEmail) ? null : body.CustomerEmail.Trim().ToLowerInvariant();
            if (email != null && !System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$")) errors.Add("customerEmail", "Enter a valid e-mail address.");
            var pickup = body.Channel == OrderChannel.InPerson;
            if (!pickup && string.IsNullOrWhiteSpace(body.DeliveryArea)) errors.Add("deliveryArea", "Delivery area is required.");
            if (!pickup && string.IsNullOrWhiteSpace(body.DeliveryAddress)) errors.Add("deliveryAddress", "Delivery address is required.");
            if (body.Items.Count == 0) errors.Add("items", "Add at least one item.");
            if (body.Items.Any(i => i.Quantity < 1 || i.Quantity > maxQuantity)) errors.Add("items", $"Quantities must be between 1 and {maxQuantity}.");
            if (body.Items.Any(i => i.UnitPrice < 0)) errors.Add("items", "Prices can't be negative.");
            if (body.Items.Any(i => i.ProductId == null && (string.IsNullOrWhiteSpace(i.CustomName) || i.UnitPrice == null)))
                errors.Add("items", "Custom pieces need a name and a price.");
            if (body.DeliveryFee < 0) errors.Add("deliveryFee", "The delivery fee can't be negative.");
            if (body.ExtraDiscount < 0) errors.Add("extraDiscount", "The discount can't be negative.");
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));

            // 2. Real products from the database
            var ids = body.Items.Where(i => i.ProductId != null).Select(i => i.ProductId.Value).Distinct().ToList();
            var products = await _appDbContext.Products
                .Where(p => ids.Contains(p.Id) && !p.IsDeleted)
                .Include(p => p.Variants)
                .Include(p => p.ColorOptions).ThenInclude(c => c.Color)
                .AsSplitQuery()
                .ToDictionaryAsync(p => p.Id);

            var staff = await GetLoggedInUserAsync();
            var order = new Order
            {
                CustomerName = body.CustomerName.Trim(),
                CustomerPhone = body.CustomerPhone.Trim(),
                CustomerEmail = email,
                DeliveryArea = string.IsNullOrWhiteSpace(body.DeliveryArea) ? "Pickup" : body.DeliveryArea.Trim(),
                DeliveryAddress = string.IsNullOrWhiteSpace(body.DeliveryAddress) ? "Picked up in person" : body.DeliveryAddress.Trim(),
                DeliveryNotes = string.IsNullOrWhiteSpace(body.DeliveryNotes) ? null : body.DeliveryNotes.Trim(),
                InternalNotes = string.IsNullOrWhiteSpace(body.InternalNotes) ? null : body.InternalNotes.Trim(),
                Channel = body.Channel,
                PaymentMethod = body.PaymentMethod,
                PaymentStatus = body.PaymentStatus,
                Status = body.Status,
                CreatedBy = string.IsNullOrWhiteSpace(staff?.FullName) ? (staff?.Email ?? "Staff") : staff.FullName,
            };
            order.Initialize();

            // The order shows in the customer's "My orders" when the e-mail belongs to an account
            if (email != null)
            {
                var normalized = email.ToUpperInvariant();
                order.UserId = await _appDbContext.ApplicationUsers
                    .Where(u => u.NormalizedEmail == normalized)
                    .Select(u => (Guid?)u.Id).FirstOrDefaultAsync();
            }

            // 3. Lines
            foreach (var line in body.Items)
            {
                if (line.ProductId == null)
                {
                    var name = line.CustomName.Trim();
                    order.Items.Add(NewLine(order.Id, null, name.Length > 200 ? name[..200] : name, null, null, null, null, line.UnitPrice.Value, line.Quantity));
                    continue;
                }

                if (!products.TryGetValue(line.ProductId.Value, out var p))
                    return BadRequest(FieldError("items", "One of the products no longer exists. Remove it and try again."));

                ProductVariant variant = null;
                if (p.Variants.Count > 0)
                {
                    variant = p.Variants.FirstOrDefault(v => v.Id == line.VariantId);
                    if (variant == null) return BadRequest(FieldError("items", $"Choose an option for \"{p.Name}\"."));
                }

                ProductColorOption color = null;
                var colors = p.ColorOptions.Where(c => c.Color != null && !c.Color.IsDeleted).ToList();
                if (colors.Count > 0)
                {
                    color = colors.FirstOrDefault(c => c.ColorId == line.ColorId);
                    if (color == null) return BadRequest(FieldError("items", $"Choose a color for \"{p.Name}\"."));
                }

                order.Items.Add(NewLine(order.Id, p.Id, p.Name, p.Slug, variant?.Id, variant?.Label, color?.Color.Name, line.UnitPrice ?? p.Price, line.Quantity));
            }

            // 4. Totals
            order.Subtotal = order.Items.Sum(i => i.LineTotal);
            if (!string.IsNullOrWhiteSpace(body.PromoCode))
            {
                var promo = await PromoRules.CheckAsync(_appDbContext, body.PromoCode, order.Subtotal);
                if (!promo.Valid) return BadRequest(FieldError("promoCode", promo.Message));
                order.PromoCode = promo.Code;
                order.Discount = promo.Discount;
            }
            order.Discount = Math.Min(order.Subtotal, order.Discount + (body.ExtraDiscount ?? 0));
            order.DeliveryFee = body.DeliveryFee ?? (pickup ? 0 : Shop.FeeFor(order.Subtotal - order.Discount));
            order.Total = order.Subtotal + order.DeliveryFee - order.Discount;

            // Counted stock goes down (never below 0 — staff may sell a piece that's still being made).
            // A cancelled order takes nothing.
            await using var tx = await _appDbContext.Database.BeginTransactionAsync();
            var lowNow = new List<Stock.Low>();
            if (order.Status != OrderStatus.Cancelled)
                (_, lowNow) = await Stock.Take(_appDbContext,
                    order.Items.Where(i => i.ProductId != null).Select(i => new Stock.Line(i.ProductId.Value, i.VariantId, i.VariantLabel, i.Quantity)), strict: false);
            _appDbContext.Orders.Add(order);
            await _appDbContext.SaveChangesAsync();
            await tx.CommitAsync();

            if (lowNow.Count > 0) OrderEmails.LowStock(lowNow);
            if (body.NotifyCustomer && email != null) OrderEmails.OrderReceived(order);

            return Ok(new { order.OrderNumber, order.Total });
        }

        private static OrderItem NewLine(Guid orderId, Guid? productId, string name, string slug, Guid? variantId, string variant, string color, decimal price, int qty) => new()
        {
            Id = Guid.NewGuid(),
            OrderId = orderId,
            ProductId = productId,
            ProductName = name,
            ProductSlug = slug,
            VariantId = variantId,
            VariantLabel = variant,
            ColorLabel = color,
            UnitPrice = price,
            Quantity = qty,
            LineTotal = price * qty,
        };

        private static object FieldError(string field, string message)
        {
            var e = new HyveReactApp.Helpers.FieldErrors();
            e.Add(field, message);
            return e.ToResponse(message);
        }

        // ---------------------------------------------------------------- testing helper
        // Creates a fake order from your real products, so you can try the Orders page before
        // the shop's checkout exists. Works ONLY while developing on your computer — on the
        // live server it answers "Not found".
        [HttpPost("CreateTestOrder")]
        [Authorize(Roles = "SuperUser,Admin")]
        public async Task<IActionResult> CreateTestOrder()
        {
            if (!_env.IsDevelopment()) return NotFound();

            var products = await _appDbContext.Products
                .Where(p => !p.IsDeleted && !p.IsDisabled)
                .OrderBy(_ => Guid.NewGuid())                     // random order
                .Take(2)
                .ToListAsync();
            if (products.Count == 0) return BadRequest(new { message = "Add a product first." });

            var order = new Order
            {
                CustomerName = "Test Customer",
                CustomerPhone = "+961 70 000 000",
                CustomerEmail = "test@example.com",
                DeliveryArea = "Beirut",
                DeliveryAddress = "Test street, building 1, floor 2",
                DeliveryNotes = "This is a test order.",
                PaymentMethod = PaymentMethod.CashOnDelivery,
            };
            order.Initialize();

            foreach (var (p, i) in products.Select((p, i) => (p, i)))
            {
                var qty = i + 1;
                order.Items.Add(new OrderItem
                {
                    Id = Guid.NewGuid(),
                    OrderId = order.Id,
                    ProductId = p.Id,
                    ProductName = p.Name,
                    ProductSlug = p.Slug,
                    VariantLabel = p.Variants.FirstOrDefault()?.Label,
                    ColorLabel = p.ColorOptions.FirstOrDefault()?.Color?.Name,
                    UnitPrice = p.Price,
                    Quantity = qty,
                    LineTotal = p.Price * qty,
                });
            }
            order.Subtotal = order.Items.Sum(i => i.LineTotal);
            order.DeliveryFee = 3;
            order.Total = order.Subtotal + order.DeliveryFee;

            _appDbContext.Orders.Add(order);
            await _appDbContext.SaveChangesAsync();
            return Ok(new { order.OrderNumber });
        }
    }
}
