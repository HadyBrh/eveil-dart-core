using HyveReactApp.Controllers;
using HyveReactApp.Enums;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HyveReactApp.Modules
{
    // ============================================================================
    //  The SHOP's API: /api/Store/...  — what customers' browsers call.
    //
    //  Open to everyone (no login): browse products, apply a promo, track an order.
    //  Needs a signed-in customer: place an order, see "my orders".
    //
    //  Golden rule: NEVER trust prices, totals or stock sent by the browser.
    //  The browser only says "product X, option Y, quantity 2"; the server looks up
    //  the real price and stock in the database and calculates everything itself.
    // ============================================================================
    [Route("api/[controller]")]
    [ApiController]
    public class StoreController : BaseController
    {
        private const int MaxQuantityPerLine = 99;

        // appsettings.json → "Shop" (delivery fee, analytics…) — see ShopOptions.cs
        private readonly ShopOptions _shop;

        public StoreController(IServiceProvider provider) : base(provider)
        {
            _shop = provider.GetRequiredService<IOptions<ShopOptions>>().Value;
        }

        // GET /api/Store/Config → the shop settings the browser needs (nothing secret)
        [HttpGet("Config")]
        [AllowAnonymous]
        public IActionResult Config() => Ok(new
        {
            deliveryFee = _shop.DeliveryFee,
            freeDeliveryFrom = _shop.FreeDeliveryFrom,
            googleAnalyticsId = string.IsNullOrWhiteSpace(_shop.GoogleAnalyticsId) ? null : _shop.GoogleAnalyticsId.Trim(),
            metaPixelId = string.IsNullOrWhiteSpace(_shop.MetaPixelId) ? null : _shop.MetaPixelId.Trim(),
        });

        // GET /api/Store/Content → homepage / footer / about texts (edited on Dashboard → Homepage)
        [HttpGet("Content")]
        [AllowAnonymous]
        public async Task<IActionResult> Content()
        {
            var content = await SiteContentController.LoadAsync(_appDbContext) ?? SiteContent.Defaults();
            return Ok(content.ToPublic());
        }

        public class SubscribeRequest
        {
            public string Email { get; set; }
        }

        // POST /api/Store/Subscribe { email } — the footer's newsletter box.
        // Signing up twice is fine (same answer), so nobody can tell which e-mails are on the list.
        [HttpPost("Subscribe")]
        [AllowAnonymous]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]
        public async Task<IActionResult> Subscribe([FromBody] SubscribeRequest body)
        {
            var email = body?.Email?.Trim().ToLowerInvariant();
            if (string.IsNullOrEmpty(email) || email.Length > 256
                || !System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
                return BadRequest(new { message = "Please enter a valid e-mail address." });

            var existing = await _appDbContext.NewsletterSubscribers.FirstOrDefaultAsync(s => s.Email == email);
            if (existing == null)
            {
                var row = new NewsletterSubscriber { Email = email };
                row.Initialize();
                _appDbContext.NewsletterSubscribers.Add(row);
            }
            else if (existing.IsDeleted)
            {
                existing.IsDeleted = false;
                existing.DateUpdated = DateTime.UtcNow;
            }

            try { await _appDbContext.SaveChangesAsync(); }
            catch (DbUpdateException) { /* two clicks at once — the e-mail is already saved */ }

            return Ok(new { message = "Thank you — you're on the list." });
        }

        // Products a shopper is allowed to see (not deleted, not switched off by the admin).
        private IQueryable<Product> VisibleProducts() =>
            _appDbContext.Products
                .Where(p => !p.IsDeleted && !p.IsDisabled)
                .Include(p => p.Category)
                .Include(p => p.Images)
                .Include(p => p.ColorOptions).ThenInclude(c => c.Color);

        // ------------------------------------------------------------------ browse

        // GET /api/Store/Catalog → categories + colors for the shop menu and filters
        [HttpGet("Catalog")]
        [AllowAnonymous]
        public async Task<IActionResult> Catalog()
        {
            var categories = await _appDbContext.Categories
                .Where(c => !c.IsDeleted && !c.IsDisabled)
                .OrderBy(c => c.SortOrder).ThenBy(c => c.Name)
                .Select(c => new { c.Name, c.NameAr, c.Slug })
                .ToListAsync();

            var colors = await _appDbContext.Colors
                .Where(c => !c.IsDeleted && !c.IsDisabled)
                .OrderBy(c => c.Name)
                .Select(c => new { c.Id, c.Name, c.NameAr, c.Hex })
                .ToListAsync();

            return Ok(new { categories, colors });
        }

        // GET /api/Store/Products?category=vases&color=...&minPrice=10&maxPrice=50&onSale=true&featured=true&search=bowl&sort=price-asc
        // Every filter is optional.
        [HttpGet("Products")]
        [AllowAnonymous]
        public async Task<IActionResult> Products(
            string category = null, Guid? color = null, decimal? minPrice = null, decimal? maxPrice = null,
            bool onSale = false, bool featured = false, string search = null, string sort = "newest")
        {
            var query = VisibleProducts();

            if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category.Slug == category);
            if (color is Guid colorId) query = query.Where(p => p.ColorOptions.Any(c => c.ColorId == colorId));
            if (minPrice is decimal min) query = query.Where(p => p.Price >= min);
            if (maxPrice is decimal max) query = query.Where(p => p.Price <= max);
            if (onSale) query = query.Where(p => p.CompareAtPrice != null && p.CompareAtPrice > p.Price);
            if (featured) query = query.Where(p => p.Featured);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim();
                query = query.Where(p => p.Name.Contains(s) || p.Description.Contains(s) || p.Category.Name.Contains(s)
                    || p.NameAr.Contains(s) || p.DescriptionAr.Contains(s) || p.Category.NameAr.Contains(s));
            }

            query = sort switch
            {
                "price-asc" => query.OrderBy(p => p.Price),
                "price-desc" => query.OrderByDescending(p => p.Price),
                _ => query.OrderByDescending(p => p.DateCreated),          // newest first
            };

            var products = await query.Include(p => p.Variants).AsSplitQuery().ToListAsync();
            return Ok(await Cards(products));
        }

        // GET /api/Store/ProductsByIds?ids=…&ids=… → the cards for the wishlist page (saved in the browser)
        [HttpGet("ProductsByIds")]
        [AllowAnonymous]
        public async Task<IActionResult> ProductsByIds([FromQuery] List<Guid> ids)
        {
            ids = (ids ?? new()).Distinct().Take(100).ToList();
            if (ids.Count == 0) return Ok(Array.Empty<object>());
            var products = await VisibleProducts().Where(p => ids.Contains(p.Id)).Include(p => p.Variants).AsSplitQuery().ToListAsync();
            var order = ids.Select((id, i) => (id, i)).ToDictionary(x => x.id, x => x.i);
            return Ok(await Cards(products.OrderBy(p => order[p.Id]).ToList()));
        }

        // GET /api/Store/Products/walnut-bowl/Related → up to 4 other pieces: same category first,
        // then featured / newest. Sold-out pieces go last.
        [HttpGet("Products/{slug}/Related")]
        [AllowAnonymous]
        public async Task<IActionResult> Related(string slug)
        {
            var product = await _appDbContext.Products.AsNoTracking()
                .Where(p => p.Slug == slug && !p.IsDeleted && !p.IsDisabled)
                .Select(p => new { p.Id, p.CategoryId })
                .FirstOrDefaultAsync();
            if (product == null) return Ok(Array.Empty<object>());

            var picks = await VisibleProducts()
                .Where(p => p.Id != product.Id)
                .OrderByDescending(p => product.CategoryId != null && p.CategoryId == product.CategoryId)
                .ThenByDescending(p => p.InStock)
                .ThenByDescending(p => p.Featured)
                .ThenByDescending(p => p.DateCreated)
                .Take(4)
                .Include(p => p.Variants)
                .AsSplitQuery()
                .ToListAsync();
            return Ok(await Cards(picks));
        }

        // GET /api/Store/Instagram → the squares for the home page's Instagram strip
        [HttpGet("Instagram")]
        [AllowAnonymous]
        public async Task<IActionResult> Instagram() => Ok(await _appDbContext.InstagramPosts
            .Where(p => !p.IsDeleted && !p.IsDisabled)
            .OrderBy(p => p.SortOrder).ThenByDescending(p => p.DateCreated)
            .Take(8)
            .Select(p => new { p.Id, p.ImageUrl, p.PostUrl, p.Caption })
            .ToListAsync());

        // ------------------------------------------------------------------ reviews

        // Average stars + number of approved reviews, for a list of products.
        private async Task<Dictionary<Guid, (double Average, int Count)>> RatingsFor(List<Guid> productIds) =>
            (await _appDbContext.ProductReviews
                .Where(r => productIds.Contains(r.ProductId) && !r.IsDeleted && !r.IsDisabled)
                .GroupBy(r => r.ProductId)
                .Select(g => new { g.Key, Average = g.Average(r => (double)r.Rating), Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => (Math.Round(x.Average, 1), x.Count));

        private async Task<IEnumerable<object>> Cards(List<Product> products)
        {
            var ratings = await RatingsFor(products.Select(p => p.Id).ToList());
            return products.Select(p => ProductCard(p, ratings.TryGetValue(p.Id, out var r) ? r : (0, 0)));
        }

        // GET /api/Store/Products/walnut-bowl/Reviews → approved reviews, newest first, + the star summary
        [HttpGet("Products/{slug}/Reviews")]
        [AllowAnonymous]
        public async Task<IActionResult> Reviews(string slug)
        {
            var productId = await _appDbContext.Products
                .Where(p => p.Slug == slug && !p.IsDeleted && !p.IsDisabled)
                .Select(p => (Guid?)p.Id).FirstOrDefaultAsync();
            if (productId == null) return NotFound(new { message = "Product not found." });

            var rows = await _appDbContext.ProductReviews
                .Where(r => r.ProductId == productId && !r.IsDeleted && !r.IsDisabled)
                .OrderByDescending(r => r.DateCreated)
                .Take(100)
                .Select(r => new { r.Id, r.Name, r.Rating, r.Text, r.PhotoUrl, r.VerifiedBuyer, r.DateCreated })
                .ToListAsync();

            return Ok(new
            {
                Average = rows.Count == 0 ? 0 : Math.Round(rows.Average(r => r.Rating), 1),
                Count = rows.Count,
                Stars = Enumerable.Range(1, 5).Reverse().Select(s => new { Stars = s, Count = rows.Count(r => r.Rating == s) }),
                Items = rows.Select(r => new { r.Id, r.Name, r.Rating, r.Text, r.PhotoUrl, r.VerifiedBuyer, Date = r.DateCreated.ToString("yyyy-MM-dd") }),
            });
        }

        public class ReviewRequest
        {
            public Guid ProductId { get; set; }
            public string Name { get; set; }
            public int Rating { get; set; }
            public string Text { get; set; }
            public string Website { get; set; }       // a hidden box: people leave it empty, spam robots fill it in
            public IFormFile Photo { get; set; }
        }

        // POST /api/Store/Review (form with an optional photo). Saved HIDDEN until the admin approves it.
        [HttpPost("Review")]
        [AllowAnonymous]
        [EnableRateLimiting(SecurityDefaults.SignupPolicy)]       // 10 an hour per visitor
        [RequestSizeLimit(UploadSafety.MaxBytes + 1024 * 1024)]
        public async Task<IActionResult> Review([FromForm] ReviewRequest body)
        {
            const string thanks = "Thank you! Your review will appear once we've had a look at it.";
            if (body == null) return BadRequest(new { message = "Missing data." });
            if (!string.IsNullOrEmpty(body.Website)) return Ok(new { message = thanks });   // a robot — pretend all is well

            var errors = new HyveReactApp.Helpers.FieldErrors();
            var name = body.Name?.Trim();
            var text = body.Text?.Trim();
            if (string.IsNullOrEmpty(name)) errors.Add("name", "Please enter your name.");
            else if (name.Length > 60) errors.Add("name", "60 characters at most.");
            if (body.Rating < 1 || body.Rating > 5) errors.Add("rating", "Choose 1 to 5 stars.");
            if (string.IsNullOrEmpty(text) || text.Length < 3) errors.Add("text", "Tell us a little about it.");
            else if (text.Length > 1500) errors.Add("text", "1500 characters at most.");

            var product = await _appDbContext.Products.AsNoTracking()
                .Where(p => p.Id == body.ProductId && !p.IsDeleted && !p.IsDisabled)
                .Select(p => new { p.Id, p.Name }).FirstOrDefaultAsync();
            if (product == null) return NotFound(new { message = "Product not found." });
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));

            var review = new ProductReview { ProductId = product.Id, Name = name, Rating = body.Rating, Text = text };
            review.Initialize();
            review.IsDisabled = true;                     // waits for the admin

            // Signed in and bought it (delivered)? → "Verified buyer"
            if (UserId is Guid uid)
            {
                review.UserId = uid;
                review.VerifiedBuyer = await _appDbContext.Orders.AnyAsync(o => o.UserId == uid
                    && o.Status == OrderStatus.Delivered && o.Items.Any(i => i.ProductId == product.Id));
            }

            if (body.Photo != null && body.Photo.Length > 0)
            {
                try
                {
                    var webRoot = _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");
                    var file = await ImageOptimizer.SaveAsync(body.Photo, Path.Combine(webRoot, "uploads", "reviews"), photosOnly: true);
                    review.PhotoUrl = $"/uploads/reviews/{file}";
                }
                catch (InvalidOperationException ex)
                {
                    return BadRequest(FieldErrorsResponse("photo", ex.Message));
                }
            }

            _appDbContext.ProductReviews.Add(review);
            await _appDbContext.SaveChangesAsync();
            OrderEmails.NewReview(review, product.Name);
            return Ok(new { message = thanks });
        }

        // GET /api/Store/Products/walnut-bowl → one product page (or 404)
        [HttpGet("Products/{slug}")]
        [AllowAnonymous]
        public async Task<IActionResult> ProductBySlug(string slug)
        {
            var product = await VisibleProducts()
                .Include(p => p.Variants)
                .AsSplitQuery()
                .FirstOrDefaultAsync(p => p.Slug == slug);

            if (product == null) return NotFound(new { message = "Product not found." });
            return Ok(new ProductObjectOutput().Mobile(product));
        }

        // The short version used in product grids (no description / variants).
        private static object ProductCard(Product p, (double Average, int Count) rating) => new
        {
            p.Id,
            p.Name,
            p.NameAr,
            p.Slug,
            p.Price,
            p.CompareAtPrice,
            p.InStock,
            p.Featured,
            Rating = rating.Average,
            ReviewCount = rating.Count,
            HasVariants = p.Variants.Count > 0,       // "+" on the card: add straight to the cart only when there's nothing to choose
            Category = p.Category == null ? null : new { p.Category.Name, p.Category.NameAr, p.Category.Slug },
            Images = p.Images.OrderBy(i => i.SortOrder).Take(2).Select(i => new { i.Url, i.Alt }),   // 2nd photo = hover image
            Colors = p.ColorOptions.Where(c => c.Color != null && !c.Color.IsDeleted && !c.Color.IsDisabled)
                .Select(c => new { c.ColorId, c.Color.Name, c.Color.NameAr, c.Color.Hex, c.InStock }),
        };

        // ------------------------------------------------------------------ promo

        public class ApplyPromoRequest
        {
            public string Code { get; set; }
            public decimal Subtotal { get; set; }
        }

        // POST /api/Store/ApplyPromo { code, subtotal } → { valid, code, discount } or { valid: false, message }
        // Only a PREVIEW for the cart — Place order checks the code again with the real subtotal.
        [HttpPost("ApplyPromo")]
        [AllowAnonymous]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]          // stops people guessing codes by the thousand
        public async Task<IActionResult> ApplyPromo([FromBody] ApplyPromoRequest body)
        {
            if (body == null || body.Subtotal <= 0) return BadRequest(new { valid = false, message = "Your cart is empty." });

            var result = await PromoRules.CheckAsync(_appDbContext, body.Code, body.Subtotal);
            return result.Valid
                ? Ok(new { valid = true, code = result.Code, discount = result.Discount })
                : BadRequest(new { valid = false, message = result.Message });
        }

        // ------------------------------------------------------------------ checkout

        public class CartLine
        {
            public Guid ProductId { get; set; }
            public Guid? VariantId { get; set; }
            public Guid? ColorId { get; set; }
            public int Quantity { get; set; }
        }

        public class PlaceOrderRequest
        {
            public string CustomerName { get; set; }
            public string CustomerPhone { get; set; }
            public string DeliveryArea { get; set; }
            public string DeliveryAddress { get; set; }
            public string DeliveryNotes { get; set; }
            public string PromoCode { get; set; }
            public List<CartLine> Items { get; set; }
        }

        // POST /api/Store/PlaceOrder → { orderNumber, total }
        [HttpPost("PlaceOrder")]
        [Authorize]                                               // must be signed in (like my-store)
        public async Task<IActionResult> PlaceOrder([FromBody] PlaceOrderRequest body)
        {
            var user = await GetLoggedInUserAsync();
            if (user == null) return Unauthorized(new { message = "Please sign in to place an order." });

            // 1. Check the form
            var errors = new HyveReactApp.Helpers.FieldErrors();
            if (body == null) return BadRequest(new { message = "Missing data." });
            body.Items ??= new();

            if (string.IsNullOrWhiteSpace(body.CustomerName)) errors.Add("customerName", "Name is required.");
            var phoneDigits = new string((body.CustomerPhone ?? "").Where(char.IsDigit).ToArray());
            if (phoneDigits.Length < 7 || phoneDigits.Length > 15) errors.Add("customerPhone", "Enter a valid phone number.");
            if (string.IsNullOrWhiteSpace(body.DeliveryArea)) errors.Add("deliveryArea", "Delivery area is required.");
            if (string.IsNullOrWhiteSpace(body.DeliveryAddress)) errors.Add("deliveryAddress", "Delivery address is required.");
            if (body.Items.Count == 0) errors.Add("items", "Your cart is empty.");
            if (body.Items.Any(i => i.Quantity < 1 || i.Quantity > MaxQuantityPerLine)) errors.Add("items", $"Quantities must be between 1 and {MaxQuantityPerLine}.");
            if (errors.Any) return BadRequest(errors.ToResponse("Please fix the highlighted fields."));

            // 2. Load the REAL products from the database
            var ids = body.Items.Select(i => i.ProductId).Distinct().ToList();
            var products = await _appDbContext.Products
                .Where(p => ids.Contains(p.Id) && !p.IsDeleted && !p.IsDisabled)
                .Include(p => p.Variants)
                .Include(p => p.ColorOptions).ThenInclude(c => c.Color)
                .AsSplitQuery()
                .ToDictionaryAsync(p => p.Id);

            // 3. Build the order lines, checking stock as we go
            var order = new Order
            {
                UserId = user.Id,
                CustomerName = body.CustomerName.Trim(),
                CustomerPhone = body.CustomerPhone.Trim(),
                CustomerEmail = user.Email,
                DeliveryArea = body.DeliveryArea.Trim(),
                DeliveryAddress = body.DeliveryAddress.Trim(),
                DeliveryNotes = string.IsNullOrWhiteSpace(body.DeliveryNotes) ? null : body.DeliveryNotes.Trim(),
                PaymentMethod = PaymentMethod.CashOnDelivery,
            };
            order.Initialize();

            foreach (var line in body.Items)
            {
                if (!products.TryGetValue(line.ProductId, out var p))
                    return Conflict(new { message = "One of the items in your cart is no longer available. Please remove it and try again." });
                if (!p.InStock)
                    return Conflict(new { message = $"\"{p.Name}\" is out of stock." });

                // Option (size...): required when the product has options
                ProductVariant variant = null;
                if (p.Variants.Count > 0)
                {
                    variant = p.Variants.FirstOrDefault(v => v.Id == line.VariantId);
                    if (variant == null) return Conflict(new { message = $"Please choose an option for \"{p.Name}\"." });
                    if (!variant.InStock) return Conflict(new { message = $"\"{p.Name} — {variant.Label}\" is out of stock." });
                }

                // Color: required when the product comes in colors
                ProductColorOption color = null;
                var colors = p.ColorOptions.Where(c => c.Color != null && !c.Color.IsDeleted && !c.Color.IsDisabled).ToList();
                if (colors.Count > 0)
                {
                    color = colors.FirstOrDefault(c => c.ColorId == line.ColorId);
                    if (color == null) return Conflict(new { message = $"Please choose a color for \"{p.Name}\"." });
                    if (!color.InStock) return Conflict(new { message = $"\"{p.Name} — {color.Color.Name}\" is out of stock." });
                }

                order.Items.Add(new OrderItem
                {
                    Id = Guid.NewGuid(),
                    OrderId = order.Id,
                    ProductId = p.Id,
                    ProductName = p.Name,
                    ProductSlug = p.Slug,
                    VariantId = variant?.Id,
                    VariantLabel = variant?.Label,
                    ColorLabel = color?.Color.Name,
                    UnitPrice = p.Price,                              // price from the DATABASE
                    Quantity = line.Quantity,
                    LineTotal = p.Price * line.Quantity,
                });
            }

            // 4. Totals
            order.Subtotal = order.Items.Sum(i => i.LineTotal);

            if (!string.IsNullOrWhiteSpace(body.PromoCode))
            {
                var promo = await PromoRules.CheckAsync(_appDbContext, body.PromoCode, order.Subtotal);
                if (!promo.Valid) return BadRequest(FieldErrorsResponse("promoCode", promo.Message));
                order.PromoCode = promo.Code;
                order.Discount = promo.Discount;
            }

            // Delivery: the fee from appsettings, free above FreeDeliveryFrom (after the discount)
            order.DeliveryFee = _shop.FeeFor(order.Subtotal - order.Discount);
            order.Total = order.Subtotal + order.DeliveryFee - order.Discount;

            // 5. Take the pieces off the stock (counted products only) and save — all or nothing.
            //    The database gives the order its number: 1001, 1002...
            await using var tx = await _appDbContext.Database.BeginTransactionAsync();
            var (stockError, lowNow) = await Stock.Take(_appDbContext,
                order.Items.Select(i => new Stock.Line(i.ProductId.Value, i.VariantId, i.VariantLabel, i.Quantity)), strict: true);
            if (stockError != null)
            {
                await tx.RollbackAsync();
                return Conflict(new { message = stockError });
            }
            _appDbContext.Orders.Add(order);
            await _appDbContext.SaveChangesAsync();
            await tx.CommitAsync();
            if (lowNow.Count > 0) OrderEmails.LowStock(lowNow);

            // 6. E-mails (sent in the background — see OrderEmails.cs)
            OrderEmails.OrderReceived(order);
            OrderEmails.NewOrderAdmin(order);

            return Ok(new { order.OrderNumber, order.Total });
        }

        private static object FieldErrorsResponse(string field, string message)
        {
            var e = new HyveReactApp.Helpers.FieldErrors();
            e.Add(field, message);
            return e.ToResponse(message);
        }

        // ------------------------------------------------------------------ after buying

        // GET /api/Store/MyOrders → the signed-in customer's orders, newest first
        [HttpGet("MyOrders")]
        [Authorize]
        public async Task<IActionResult> MyOrders()
        {
            var orders = await _appDbContext.Orders
                .Where(o => o.UserId == UserId)
                .Include(o => o.Items)
                .OrderByDescending(o => o.DateCreated)
                .ToListAsync();
            return Ok(new OrderObjectOutput().Mobile(orders));
        }

        public class TrackOrderRequest
        {
            public int OrderNumber { get; set; }
            public string Phone { get; set; }
        }

        // POST /api/Store/TrackOrder { orderNumber, phone } — no login needed.
        // The phone must match the order, so strangers can't look up other people's orders.
        [HttpPost("TrackOrder")]
        [AllowAnonymous]
        [EnableRateLimiting(SecurityDefaults.AuthPolicy)]          // stops guessing order numbers
        public async Task<IActionResult> TrackOrder([FromBody] TrackOrderRequest body)
        {
            const string notFound = "We couldn't find an order with that phone number and order number. Double check and try again, or message us on WhatsApp.";

            var digits = new string((body?.Phone ?? "").Where(char.IsDigit).ToArray());
            if (body == null || body.OrderNumber <= 0 || digits.Length < 7) return NotFound(new { message = notFound });

            var order = await _appDbContext.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.OrderNumber == body.OrderNumber);
            if (order == null || !PhonesMatch(order.CustomerPhone, digits)) return NotFound(new { message = notFound });

            return Ok(new OrderObjectOutput().Mobile(order));
        }

        // "+961 70 123 456" matches "70123456": compare digits only, allowing a missing country code.
        private static bool PhonesMatch(string stored, string typedDigits)
        {
            var a = new string((stored ?? "").Where(char.IsDigit).ToArray());
            if (a.Length == 0 || typedDigits.Length == 0) return false;
            return a.EndsWith(typedDigits) || typedDigits.EndsWith(a);
        }
    }
}
