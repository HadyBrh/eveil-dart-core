using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class ProductObjectOutput : AbstractObjectOutput<Product>
    {
        public override List<object> Web(List<Product> items) => items?.Select(Web).ToList();

        // Admin: everything the edit form needs
        public override object Web(Product item) => item == null ? null : new
        {
            item.Id,
            item.Name,
            item.NameAr,
            item.Slug,
            item.Price,
            item.CompareAtPrice,
            item.Description,
            item.DescriptionAr,
            item.HeightCm,
            item.WidthCm,
            item.DepthCm,
            item.InStock,
            item.TrackStock,
            item.StockQuantity,
            item.LowStockAlert,
            item.Featured,
            item.CategoryId,
            CategoryName = item.Category?.Name,
            CoverUrl = item.Images?.OrderBy(i => i.SortOrder).FirstOrDefault()?.Url,
            Images = item.Images?.OrderBy(i => i.SortOrder).Select(i => new { i.Url, i.Alt }),
            Variants = item.Variants?.OrderBy(v => v.SortOrder).Select(v => new { v.Id, v.Label, v.Sku, v.InStock, v.StockQuantity }),
            ColorOptions = item.ColorOptions?.Select(c => new { c.ColorId, c.Color?.Name, c.Color?.Hex, c.InStock }),
            item.IsDeleted,
            item.IsDisabled,
            DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
        };

        public override List<object> Mobile(List<Product> items) => items?.Select(Mobile).ToList();

        // Shop: what a shopper sees (no internal fields). Used by the storefront in Phase 6.
        public override object Mobile(Product item) => item == null ? null : new
        {
            item.Id,
            item.Name,
            item.NameAr,
            item.Slug,
            item.Price,
            item.CompareAtPrice,
            item.Description,
            item.DescriptionAr,
            item.HeightCm,
            item.WidthCm,
            item.DepthCm,
            item.InStock,
            item.Featured,
            Left = item.TrackStock && item.Variants.Count == 0 ? item.StockQuantity : (int?)null,
            item.LowStockAlert,
            Category = item.Category == null ? null : new { item.Category.Name, item.Category.NameAr, item.Category.Slug },
            Images = item.Images?.OrderBy(i => i.SortOrder).Select(i => new { i.Url, i.Alt }),
            Variants = item.Variants?.OrderBy(v => v.SortOrder).Select(v => new { v.Id, v.Label, v.InStock, Left = item.TrackStock ? v.StockQuantity : (int?)null }),
            Colors = item.ColorOptions?.Where(c => c.Color != null && !c.Color.IsDeleted && !c.Color.IsDisabled)
                .Select(c => new { c.ColorId, c.Color.Name, c.Color.NameAr, c.Color.Hex, c.InStock }),
        };
    }
}
