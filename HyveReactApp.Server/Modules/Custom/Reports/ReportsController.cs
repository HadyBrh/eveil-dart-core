using HyveReactApp.Controllers;
using HyveReactApp.Enums;
using HyveReactApp.Helpers;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Cell = HyveReactApp.Helpers.DashboardReportRenderer.Cell;
using Sheet = HyveReactApp.Helpers.DashboardReportRenderer.Sheet;

namespace HyveReactApp.Modules
{
    // ============================================================================
    //  Store reports: /api/Reports/...   (admin only)
    //
    //    GET Sales?from=2026-12-01&to=2026-12-31     → sales numbers, charts, top lists
    //    GET Products?from=...&to=...                → every product: stock + how it sold
    //    GET Export?kind=sales|products&from&to      → the same as an Excel file
    //
    //  Dates are days on the SHOP's clock (Settings → time zone), both days included.
    //  "Sales" never count cancelled orders. Product revenue = line totals (before
    //  order-level discounts and delivery), so it can be a bit higher than the sales total.
    // ============================================================================
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser,Admin")]
    public class ReportsController : BaseController
    {
        private const int MaxDays = 3 * 366;

        public ReportsController(IServiceProvider provider) : base(provider) { }

        // ------------------------------------------------------------------ helpers

        private record Range(DateTime From, DateTime To, DateTime FromUtc, DateTime ToUtc)
        {
            public int Days => (To - From).Days + 1;
        }

        // "2026-12-01" … "2026-12-31" (site days) → the UTC moments to filter with. Default: last 30 days.
        private static Range ReadRange(string from, string to)
        {
            var today = DateTimeUtility.SiteToday();
            var f = DateTime.TryParse(from, out var a) ? a.Date : today.AddDays(-29);
            var t = DateTime.TryParse(to, out var b) ? b.Date : today;
            if (t < f) (f, t) = (t, f);
            if ((t - f).Days > MaxDays) f = t.AddDays(-MaxDays);
            return new Range(f, t, DateTimeUtility.ConvertLocalToUtc(f), DateTimeUtility.ConvertLocalToUtc(t.AddDays(1)));
        }

        private Task<List<Order>> OrdersIn(DateTime fromUtc, DateTime toUtc) =>
            _appDbContext.Orders
                .Where(o => !o.IsDeleted && o.DateCreated >= fromUtc && o.DateCreated < toUtc)
                .Include(o => o.Items)
                .AsSplitQuery()
                .OrderBy(o => o.DateCreated)
                .ToListAsync();

        private static string Digits(string phone) => new string((phone ?? "").Where(char.IsDigit).ToArray());

        // Same person = same phone (last 8 digits, so "+961 70…" and "70…" match)
        private static string CustomerKey(Order o)
        {
            var d = Digits(o.CustomerPhone);
            return d.Length > 8 ? d[^8..] : d;
        }

        private static double? Change(decimal now, decimal before) => before == 0 ? null : (double)((now - before) / before) * 100.0;

        // ------------------------------------------------------------------ sales

        private class SalesData
        {
            public Range Range;
            public List<Order> Orders;          // every order in the range (cancelled included)
            public List<Order> Valid;           // not cancelled
            public object Json;
        }

        private async Task<SalesData> BuildSales(string from, string to)
        {
            var r = ReadRange(from, to);
            var orders = await OrdersIn(r.FromUtc, r.ToUtc);
            var valid = orders.Where(o => o.Status != OrderStatus.Cancelled).ToList();

            // Same length just before, for "+12% vs previous period"
            var prevFromUtc = DateTimeUtility.ConvertLocalToUtc(r.From.AddDays(-r.Days));
            var prev = await _appDbContext.Orders
                .Where(o => !o.IsDeleted && o.Status != OrderStatus.Cancelled && o.DateCreated >= prevFromUtc && o.DateCreated < r.FromUtc)
                .Select(o => new { o.Total })
                .ToListAsync();

            // Customers seen before this period → "returning"
            var earlierPhones = (await _appDbContext.Orders
                    .Where(o => !o.IsDeleted && o.Status != OrderStatus.Cancelled && o.DateCreated < r.FromUtc)
                    .Select(o => o.CustomerPhone).ToListAsync())
                .Select(p => { var d = Digits(p); return d.Length > 8 ? d[^8..] : d; })
                .ToHashSet();

            decimal revenue = valid.Sum(o => o.Total), prevRevenue = prev.Sum(o => o.Total);
            int count = valid.Count, prevCount = prev.Count;
            var customers = valid.GroupBy(CustomerKey).ToList();
            var lines = valid.SelectMany(o => o.Items).ToList();

            // Chart: one point per day (per month for long ranges)
            var monthly = r.Days > 92;
            DateTime Bucket(DateTime utc)
            {
                var d = DateTimeUtility.ConvertUtcToLocal(utc).Date;
                return monthly ? new DateTime(d.Year, d.Month, 1) : d;
            }
            var byBucket = valid.GroupBy(o => Bucket(o.DateCreated)).ToDictionary(g => g.Key, g => g.ToList());
            var points = new List<object>();
            for (var d = monthly ? new DateTime(r.From.Year, r.From.Month, 1) : r.From; d <= r.To; d = monthly ? d.AddMonths(1) : d.AddDays(1))
            {
                byBucket.TryGetValue(d, out var list);
                points.Add(new { Date = d.ToString(monthly ? "yyyy-MM" : "yyyy-MM-dd"), Revenue = list?.Sum(o => o.Total) ?? 0, Orders = list?.Count ?? 0 });
            }

            // Category of each product (orders only keep the product id)
            var productIds = lines.Where(l => l.ProductId != null).Select(l => l.ProductId.Value).Distinct().ToList();
            var categoryOf = await _appDbContext.Products
                .Where(p => productIds.Contains(p.Id))
                .Select(p => new { p.Id, Category = p.Category != null ? p.Category.Name : null })
                .ToDictionaryAsync(p => p.Id, p => p.Category);

            object Group<TKey>(IEnumerable<Order> src, Func<Order, TKey> key) => src
                .GroupBy(key)
                .Select(g => new { Key = g.Key.ToString(), Count = g.Count(), Total = g.Sum(o => o.Total) })
                .OrderByDescending(x => x.Total)
                .ToList();

            var json = new
            {
                Range = new { From = r.From.ToString("yyyy-MM-dd"), To = r.To.ToString("yyyy-MM-dd"), r.Days, Granularity = monthly ? "month" : "day" },
                Kpis = new
                {
                    Revenue = revenue,
                    RevenueChange = Change(revenue, prevRevenue),
                    Orders = count,
                    OrdersChange = Change(count, prevCount),
                    AverageOrder = count == 0 ? 0 : Math.Round(revenue / count, 2),
                    ItemsSold = lines.Sum(l => l.Quantity),
                    Discounts = valid.Sum(o => o.Discount),
                    DeliveryFees = valid.Sum(o => o.DeliveryFee),
                    Collected = valid.Where(o => o.PaymentStatus == PaymentStatus.Paid).Sum(o => o.Total),
                    Outstanding = valid.Where(o => o.PaymentStatus is PaymentStatus.Unpaid or PaymentStatus.AwaitingConfirmation).Sum(o => o.Total),
                    Refunded = valid.Where(o => o.PaymentStatus == PaymentStatus.Refunded).Sum(o => o.Total),
                    Cancelled = orders.Count(o => o.Status == OrderStatus.Cancelled),
                    CancelledValue = orders.Where(o => o.Status == OrderStatus.Cancelled).Sum(o => o.Total),
                    Customers = customers.Count,
                    NewCustomers = customers.Count(g => !earlierPhones.Contains(g.Key)),
                    ReturningCustomers = customers.Count(g => earlierPhones.Contains(g.Key)),
                },
                Trend = points,
                ByStatus = Group(orders, o => o.Status),
                ByChannel = Group(valid, o => o.Channel),
                ByPaymentMethod = Group(valid, o => o.PaymentMethod),
                ByPaymentStatus = Group(valid, o => o.PaymentStatus),
                ByArea = valid.GroupBy(o => string.IsNullOrWhiteSpace(o.DeliveryArea) ? "—" : o.DeliveryArea.Trim())
                    .Select(g => new { Key = g.Key, Count = g.Count(), Total = g.Sum(o => o.Total) })
                    .OrderByDescending(x => x.Count).Take(10).ToList(),
                TopProducts = lines
                    .GroupBy(l => l.ProductId?.ToString() ?? "custom:" + l.ProductName)
                    .Select(g => new { Name = g.First().ProductName + (g.First().ProductId == null ? " (custom)" : ""), Quantity = g.Sum(l => l.Quantity), Revenue = g.Sum(l => l.LineTotal) })
                    .OrderByDescending(x => x.Revenue).Take(10).ToList(),
                ByCategory = lines
                    .GroupBy(l => l.ProductId is Guid id && categoryOf.TryGetValue(id, out var c) && c != null ? c : (l.ProductId == null ? "Custom pieces" : "No category"))
                    .Select(g => new { Key = g.Key, Quantity = g.Sum(l => l.Quantity), Revenue = g.Sum(l => l.LineTotal) })
                    .OrderByDescending(x => x.Revenue).ToList(),
                PromoCodes = valid.Where(o => o.PromoCode != null)
                    .GroupBy(o => o.PromoCode)
                    .Select(g => new { Code = g.Key, Orders = g.Count(), Discount = g.Sum(o => o.Discount), Revenue = g.Sum(o => o.Total) })
                    .OrderByDescending(x => x.Orders).ToList(),
                TopCustomers = customers
                    .Select(g => new
                    {
                        Name = g.OrderByDescending(o => o.DateCreated).First().CustomerName,
                        Phone = g.OrderByDescending(o => o.DateCreated).First().CustomerPhone,
                        Orders = g.Count(),
                        Spent = g.Sum(o => o.Total),
                        Returning = earlierPhones.Contains(g.Key),
                    })
                    .OrderByDescending(x => x.Spent).Take(10).ToList(),
            };

            return new SalesData { Range = r, Orders = orders, Valid = valid, Json = json };
        }

        [HttpGet("Sales")]
        public async Task<IActionResult> Sales(string from = null, string to = null)
        {
            try { return Ok((await BuildSales(from, to)).Json); }
            catch (Exception ex) { return BadRequest(SafeError.Of(ex)); }
        }

        // ------------------------------------------------------------------ products & stock

        // properties (not fields) so they are sent to the browser as JSON
        private class ProductRow
        {
            public string Name { get; set; }
            public string Category { get; set; }
            public decimal Price { get; set; }
            public string Status { get; set; }
            public string Stock { get; set; }
            public string Left { get; set; }              // "4", "Small 2 · Large 0", or null when not counted
            public string OutOfStockOptions { get; set; }
            public int UnitsSold { get; set; }
            public int OrdersCount { get; set; }
            public decimal Revenue { get; set; }
            public string LastSold { get; set; }
        }

        private async Task<(Range range, List<ProductRow> rows, object summary)> BuildProducts(string from, string to)
        {
            var r = ReadRange(from, to);

            var products = await _appDbContext.Products
                .Where(p => !p.IsDeleted)
                .Include(p => p.Category)
                .Include(p => p.Variants)
                .Include(p => p.ColorOptions).ThenInclude(c => c.Color)
                .AsSplitQuery()
                .ToListAsync();

            // Sales lines in the range (cancelled orders don't count)
            var sold = await _appDbContext.OrderItems
                .Where(i => i.ProductId != null)
                .Join(_appDbContext.Orders.Where(o => !o.IsDeleted && o.Status != OrderStatus.Cancelled),
                      i => i.OrderId, o => o.Id, (i, o) => new { i.ProductId, i.Quantity, i.LineTotal, o.Id, o.DateCreated })
                .ToListAsync();

            var inRange = sold.Where(s => s.DateCreated >= r.FromUtc && s.DateCreated < r.ToUtc)
                .GroupBy(s => s.ProductId.Value)
                .ToDictionary(g => g.Key, g => new { Units = g.Sum(x => x.Quantity), Revenue = g.Sum(x => x.LineTotal), Orders = g.Select(x => x.Id).Distinct().Count() });
            var lastSold = sold.GroupBy(s => s.ProductId.Value).ToDictionary(g => g.Key, g => g.Max(x => x.DateCreated));

            var rows = products.Select(p =>
            {
                var colors = p.ColorOptions.Where(c => c.Color != null && !c.Color.IsDeleted).ToList();
                var outOptions = p.Variants.Where(v => !v.InStock).Select(v => v.Label)
                    .Concat(colors.Where(c => !c.InStock).Select(c => c.Color.Name)).ToList();
                var allVariantsOut = p.Variants.Count > 0 && p.Variants.All(v => !v.InStock);
                var allColorsOut = colors.Count > 0 && colors.All(c => !c.InStock);
                var stock = !p.InStock || allVariantsOut || allColorsOut ? "Out of stock" : outOptions.Count > 0 ? "Some options out" : "In stock";

                // Counted stock: "Low stock" when something is at or below the alert level
                string left = null;
                if (p.TrackStock)
                {
                    var counts = p.Variants.Count > 0 ? p.Variants.OrderBy(v => v.SortOrder).Select(v => v.StockQuantity).ToList() : new List<int> { p.StockQuantity };
                    left = p.Variants.Count > 0
                        ? string.Join(" · ", p.Variants.OrderBy(v => v.SortOrder).Select(v => $"{v.Label} {v.StockQuantity}"))
                        : p.StockQuantity.ToString();
                    if (stock != "Out of stock" && counts.Any(c => c <= p.LowStockAlert)) stock = "Low stock";
                }

                inRange.TryGetValue(p.Id, out var s);
                return new ProductRow
                {
                    Name = p.Name,
                    Category = p.Category?.Name ?? "—",
                    Price = p.Price,
                    Status = p.IsDisabled ? "Hidden" : "Visible",
                    Stock = stock,
                    Left = left,
                    OutOfStockOptions = string.Join(", ", outOptions),
                    UnitsSold = s?.Units ?? 0,
                    Revenue = s?.Revenue ?? 0,
                    OrdersCount = s?.Orders ?? 0,
                    LastSold = lastSold.TryGetValue(p.Id, out var last) ? DateTimeUtility.LocalDate(last) : null,
                };
            })
            .OrderByDescending(x => x.Revenue).ThenBy(x => x.Name)
            .ToList();

            var summary = new
            {
                Products = rows.Count,
                Visible = rows.Count(x => x.Status == "Visible"),
                Hidden = rows.Count(x => x.Status == "Hidden"),
                OutOfStock = rows.Count(x => x.Stock == "Out of stock"),
                SomeOptionsOut = rows.Count(x => x.Stock == "Some options out"),
                LowStock = rows.Count(x => x.Stock == "Low stock"),
                NotSold = rows.Count(x => x.UnitsSold == 0 && x.Status == "Visible"),
                UnitsSold = rows.Sum(x => x.UnitsSold),
                Revenue = rows.Sum(x => x.Revenue),
            };
            return (r, rows, summary);
        }

        [HttpGet("Products")]
        public async Task<IActionResult> Products(string from = null, string to = null)
        {
            try
            {
                var (r, rows, summary) = await BuildProducts(from, to);
                return Ok(new
                {
                    Range = new { From = r.From.ToString("yyyy-MM-dd"), To = r.To.ToString("yyyy-MM-dd"), r.Days },
                    Summary = summary,
                    Items = rows,
                });
            }
            catch (Exception ex) { return BadRequest(SafeError.Of(ex)); }
        }

        // ------------------------------------------------------------------ Excel

        [HttpGet("Export")]
        public async Task<IActionResult> Export(string kind = "sales", string from = null, string to = null)
        {
            try
            {
                byte[] file;
                string name;
                if (kind == "products")
                {
                    var (r, rows, _) = await BuildProducts(from, to);
                    file = DashboardReportRenderer.WriteXlsx(new List<Sheet> { ProductsSheet(r, rows) }, false);
                    name = $"products-{r.From:yyyy-MM-dd}-to-{r.To:yyyy-MM-dd}.xlsx";
                }
                else
                {
                    var s = await BuildSales(from, to);
                    var (_, rows, _) = await BuildProducts(from, to);
                    file = DashboardReportRenderer.WriteXlsx(SalesSheets(s, rows), false);
                    name = $"sales-{s.Range.From:yyyy-MM-dd}-to-{s.Range.To:yyyy-MM-dd}.xlsx";
                }
                return File(file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", name);
            }
            catch (Exception ex) { return BadRequest(SafeError.Of(ex)); }
        }

        // Styles: 0 text, 1 header, 2 money, 3 date-time, 4 title, 5 whole number, 6 percent
        private static Cell H(string s) => new(s, 1);
        private static Cell M(decimal v) => new(v, 2);
        private static Cell N(int v) => new((decimal)v, 5);

        private static List<Sheet> SalesSheets(SalesData s, List<ProductRow> products)
        {
            var r = s.Range;
            var valid = s.Valid;
            var revenue = valid.Sum(o => o.Total);

            var summary = new Sheet { Name = "Summary", Widths = new double[] { 34, 18 } };
            summary.Rows.Add(new() { new("Sales report", 4) });
            summary.Rows.Add(new() { new($"{r.From:d MMM yyyy} – {r.To:d MMM yyyy}") });
            summary.Rows.Add(new());
            summary.Rows.Add(new() { H("Metric"), H("Value") });
            summary.Rows.Add(new() { new("Revenue (not cancelled)"), M(revenue) });
            summary.Rows.Add(new() { new("Orders"), N(valid.Count) });
            summary.Rows.Add(new() { new("Average order"), M(valid.Count == 0 ? 0 : Math.Round(revenue / valid.Count, 2)) });
            summary.Rows.Add(new() { new("Items sold"), N(valid.SelectMany(o => o.Items).Sum(i => i.Quantity)) });
            summary.Rows.Add(new() { new("Discounts given"), M(valid.Sum(o => o.Discount)) });
            summary.Rows.Add(new() { new("Delivery fees"), M(valid.Sum(o => o.DeliveryFee)) });
            summary.Rows.Add(new() { new("Paid"), M(valid.Where(o => o.PaymentStatus == PaymentStatus.Paid).Sum(o => o.Total)) });
            summary.Rows.Add(new() { new("Not paid yet"), M(valid.Where(o => o.PaymentStatus is PaymentStatus.Unpaid or PaymentStatus.AwaitingConfirmation).Sum(o => o.Total)) });
            summary.Rows.Add(new() { new("Cancelled orders"), N(s.Orders.Count(o => o.Status == OrderStatus.Cancelled)) });
            summary.Rows.Add(new() { new("Customers"), N(valid.GroupBy(CustomerKey).Count()) });

            var orders = new Sheet { Name = "Orders", FreezeRow = 1, Widths = new double[] { 10, 18, 24, 18, 16, 12, 14, 18, 16, 10, 12, 10, 12, 16 } };
            orders.Rows.Add(new() { H("Order"), H("Date"), H("Customer"), H("Phone"), H("Area"), H("Channel"), H("Status"), H("Payment"), H("Paid?"), H("Items"), H("Subtotal"), H("Discount"), H("Delivery"), H("Total") });
            foreach (var o in s.Orders)
                orders.Rows.Add(new()
                {
                    new($"#{o.OrderNumber}"), new(DateTimeUtility.ConvertUtcToLocal(o.DateCreated), 3), new(o.CustomerName), new(o.CustomerPhone), new(o.DeliveryArea),
                    new(o.Channel.ToString()), new(o.Status.ToString()), new(o.PaymentMethod.ToString()), new(o.PaymentStatus.ToString()),
                    N(o.Items.Sum(i => i.Quantity)), M(o.Subtotal), M(o.Discount), M(o.DeliveryFee), M(o.Total),
                });

            var lines = new Sheet { Name = "Items sold", FreezeRow = 1, Widths = new double[] { 10, 18, 30, 16, 16, 10, 12, 12 } };
            lines.Rows.Add(new() { H("Order"), H("Date"), H("Product"), H("Option"), H("Color"), H("Qty"), H("Price"), H("Line total") });
            foreach (var o in valid)
                foreach (var i in o.Items)
                    lines.Rows.Add(new()
                    {
                        new($"#{o.OrderNumber}"), new(DateTimeUtility.ConvertUtcToLocal(o.DateCreated), 3), new(i.ProductName + (i.ProductId == null ? " (custom)" : "")),
                        new(i.VariantLabel), new(i.ColorLabel), N(i.Quantity), M(i.UnitPrice), M(i.LineTotal),
                    });

            var customers = new Sheet { Name = "Customers", FreezeRow = 1, Widths = new double[] { 26, 18, 28, 10, 14, 18 } };
            customers.Rows.Add(new() { H("Customer"), H("Phone"), H("E-mail"), H("Orders"), H("Spent"), H("Last order") });
            foreach (var g in valid.GroupBy(CustomerKey).OrderByDescending(g => g.Sum(o => o.Total)))
            {
                var last = g.OrderByDescending(o => o.DateCreated).First();
                customers.Rows.Add(new() { new(last.CustomerName), new(last.CustomerPhone), new(last.CustomerEmail), N(g.Count()), M(g.Sum(o => o.Total)), new(DateTimeUtility.ConvertUtcToLocal(last.DateCreated), 3) });
            }

            return new List<Sheet> { summary, orders, lines, ProductsSheet(r, products), customers };
        }

        private static Sheet ProductsSheet(Range r, List<ProductRow> rows)
        {
            var sh = new Sheet { Name = "Products & stock", FreezeRow = 1, Widths = new double[] { 30, 18, 12, 10, 18, 22, 30, 12, 10, 14, 14 } };
            sh.Rows.Add(new() { H("Product"), H("Category"), H("Price"), H("Shown"), H("Stock"), H("Left"), H("Out of stock options"), H("Units sold"), H("Orders"), H("Revenue"), H("Last sold") });
            foreach (var p in rows)
                sh.Rows.Add(new() { new(p.Name), new(p.Category), M(p.Price), new(p.Status), new(p.Stock), new(p.Left ?? "not counted"), new(p.OutOfStockOptions), N(p.UnitsSold), N(p.OrdersCount), M(p.Revenue), new(p.LastSold ?? "never") });
            return sh;
        }
    }
}
