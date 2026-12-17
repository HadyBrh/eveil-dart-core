using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    // ============================================================================
    //  Stock counting for products with "Track stock" switched on.
    //
    //    Take(...)    — an order was placed: take the pieces off
    //    Return(...)  — an order was cancelled: put them back
    //    ApplyFlags() — after the admin edits the numbers: work out "In stock"
    //
    //  Take/Return change the numbers with a single SQL UPDATE each
    //  ("…SET StockQuantity = StockQuantity - 2 WHERE StockQuantity >= 2"), so two shoppers
    //  buying the last piece at the same moment can't both get it.
    //  Call them inside the same database transaction as the order save.
    // ============================================================================
    public static class Stock
    {
        public record Line(Guid ProductId, Guid? VariantId, string VariantLabel, int Quantity);

        // A tracked piece that is now at or below its alert level (for the admin e-mail)
        public record Low(string Name, int Left);

        // Product edited in the dashboard → In stock = "there is at least one piece".
        public static void ApplyFlags(Product p, IEnumerable<ProductVariant> variants)
        {
            if (!p.TrackStock) return;
            var list = variants.ToList();
            foreach (var v in list) v.InStock = v.StockQuantity > 0;
            p.InStock = list.Count > 0 ? list.Any(v => v.StockQuantity > 0) : p.StockQuantity > 0;
        }

        // strict = the shop: refuse when there isn't enough (returns the message to show).
        // not strict = staff orders: take what's there, never below 0.
        public static async Task<(string Error, List<Low> LowNow)> Take(AppDbContext db, IEnumerable<Line> lines, bool strict)
        {
            var low = new List<Low>();
            foreach (var g in Merge(lines))
            {
                var p = await db.Products.AsNoTracking().FirstOrDefaultAsync(x => x.Id == g.ProductId);
                if (p == null || !p.TrackStock) continue;
                var q = g.Quantity;

                if (g.VariantId is Guid vid)
                {
                    var rows = strict
                        ? await db.ProductVariants.Where(v => v.Id == vid && v.StockQuantity >= q)
                            .ExecuteUpdateAsync(s => s.SetProperty(v => v.StockQuantity, v => v.StockQuantity - q))
                        : await db.ProductVariants.Where(v => v.Id == vid)
                            .ExecuteUpdateAsync(s => s.SetProperty(v => v.StockQuantity, v => v.StockQuantity >= q ? v.StockQuantity - q : 0));
                    if (rows == 0)
                    {
                        var v = await db.ProductVariants.AsNoTracking().FirstOrDefaultAsync(x => x.Id == vid);
                        if (strict && v != null) return (Short(p.Name + " — " + v.Label, v.StockQuantity), low);
                        continue;
                    }
                }
                else
                {
                    var rows = strict
                        ? await db.Products.Where(x => x.Id == p.Id && x.StockQuantity >= q)
                            .ExecuteUpdateAsync(s => s.SetProperty(x => x.StockQuantity, x => x.StockQuantity - q))
                        : await db.Products.Where(x => x.Id == p.Id)
                            .ExecuteUpdateAsync(s => s.SetProperty(x => x.StockQuantity, x => x.StockQuantity >= q ? x.StockQuantity - q : 0));
                    if (rows == 0 && strict) return (Short(p.Name, p.StockQuantity), low);
                }

                low.AddRange(await RefreshFlags(db, p));
            }
            return (null, low);
        }

        public static async Task Return(AppDbContext db, IEnumerable<Line> lines)
        {
            foreach (var g in Merge(lines))
            {
                var p = await db.Products.AsNoTracking().FirstOrDefaultAsync(x => x.Id == g.ProductId);
                if (p == null || !p.TrackStock) continue;
                var q = g.Quantity;
                if (g.VariantId is Guid vid)
                    await db.ProductVariants.Where(v => v.Id == vid).ExecuteUpdateAsync(s => s.SetProperty(v => v.StockQuantity, v => v.StockQuantity + q));
                else
                    await db.Products.Where(x => x.Id == p.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.StockQuantity, x => x.StockQuantity + q));
                await RefreshFlags(db, p);
            }
        }

        // Order lines → stock lines. Old orders didn't save the option's id: find it by its name.
        public static async Task<List<Line>> LinesOf(AppDbContext db, Order order)
        {
            var result = new List<Line>();
            foreach (var i in order.Items.Where(i => i.ProductId != null))
            {
                var vid = i.VariantId;
                if (vid == null && !string.IsNullOrEmpty(i.VariantLabel))
                    vid = await db.ProductVariants.Where(v => v.ProductId == i.ProductId && v.Label == i.VariantLabel)
                        .Select(v => (Guid?)v.Id).FirstOrDefaultAsync();
                result.Add(new Line(i.ProductId.Value, vid, i.VariantLabel, i.Quantity));
            }
            return result;
        }

        // ------------------------------------------------------------------ helpers

        private static string Short(string name, int left) => left <= 0
            ? $"Sorry, \"{name}\" just sold out. Please remove it from your cart."
            : $"Only {left} of \"{name}\" left — please lower the quantity in your cart.";

        // Same product + option on two cart lines (e.g. two colors) → one stock change
        private static IEnumerable<Line> Merge(IEnumerable<Line> lines) => lines
            .Where(l => l.Quantity > 0)
            .GroupBy(l => (l.ProductId, l.VariantId))
            .Select(g => new Line(g.Key.ProductId, g.Key.VariantId, g.First().VariantLabel, g.Sum(l => l.Quantity)));

        // Re-reads the numbers and sets the In stock switches. Returns anything now running low.
        private static async Task<List<Low>> RefreshFlags(AppDbContext db, Product p)
        {
            var low = new List<Low>();
            var variants = await db.ProductVariants.AsNoTracking().Where(v => v.ProductId == p.Id).ToListAsync();
            bool inStock;
            if (variants.Count > 0)
            {
                await db.ProductVariants.Where(v => v.ProductId == p.Id).ExecuteUpdateAsync(s => s.SetProperty(v => v.InStock, v => v.StockQuantity > 0));
                inStock = variants.Any(v => v.StockQuantity > 0);
                low.AddRange(variants.Where(v => v.StockQuantity <= p.LowStockAlert).Select(v => new Low($"{p.Name} — {v.Label}", v.StockQuantity)));
            }
            else
            {
                var qty = await db.Products.Where(x => x.Id == p.Id).Select(x => x.StockQuantity).FirstAsync();
                inStock = qty > 0;
                if (qty <= p.LowStockAlert) low.Add(new Low(p.Name, qty));
            }
            await db.Products.Where(x => x.Id == p.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.InStock, inStock));
            return low;
        }
    }
}
