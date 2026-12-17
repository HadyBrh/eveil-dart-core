using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // A product in the shop. It owns 3 lists that live in their own tables:
    //   Images        → ProductImages        (photos, first one = cover)
    //   Variants      → ProductVariants      (options like "Small" / "Large")
    //   ColorOptions  → ProductColorOptions  (which Colors it comes in)
    [Index(nameof(Slug))]
    public class Product : Entity<Product>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(200)]
        public string Name { get; set; }

        [MaxLength(200)]
        public string Slug { get; set; }                 // /products/walnut-bowl

        [MaxLength(200)]
        public string NameAr { get; set; }     // Arabic name for the Arabic shop (optional — English is shown when empty)

        [Precision(18, 2)]
        public decimal Price { get; set; }

        [Precision(18, 2)]
        public decimal? CompareAtPrice { get; set; }     // optional "was" price, shown crossed out

        public string Description { get; set; }          // no MaxLength → unlimited text
        public string DescriptionAr { get; set; }        // Arabic description (optional)

        public double? HeightCm { get; set; }            // "?" = optional (can be empty)
        public double? WidthCm { get; set; }
        public double? DepthCm { get; set; }

        public bool InStock { get; set; } = true;

        // Stock counting (optional). Off = the "In stock" switches decide, like before.
        // On  = the shop sells only what's counted, every order takes pieces off, a cancelled
        //       order puts them back, and "In stock" is worked out from the numbers.
        //       Products WITH options count per option (ProductVariant.StockQuantity);
        //       products without options use StockQuantity below. Colors are not counted.
        public bool TrackStock { get; set; }
        public int StockQuantity { get; set; }
        public int LowStockAlert { get; set; } = 2;      // e-mail the admin when it drops to this many or fewer

        public bool Featured { get; set; }               // shown on the home page

        // Link to a Category (optional). "virtual" lets EF load it automatically when used.
        public Guid? CategoryId { get; set; }
        public virtual Category Category { get; set; }

        public virtual List<ProductImage> Images { get; set; } = new();
        public virtual List<ProductVariant> Variants { get; set; } = new();
        public virtual List<ProductColorOption> ColorOptions { get; set; } = new();

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Name;

        public override void SetId() => throw new NotImplementedException();

        // Plain fields only — the 3 lists are synced by the controller.
        public override void Update(Product item)
        {
            Name = item.Name;
            Slug = item.Slug;
            Price = item.Price;
            CompareAtPrice = item.CompareAtPrice;
            Description = item.Description;
            NameAr = item.NameAr;
            DescriptionAr = item.DescriptionAr;
            HeightCm = item.HeightCm;
            WidthCm = item.WidthCm;
            DepthCm = item.DepthCm;
            InStock = item.InStock;
            TrackStock = item.TrackStock;
            StockQuantity = item.StockQuantity;
            LowStockAlert = item.LowStockAlert;
            Featured = item.Featured;
            CategoryId = item.CategoryId;
            DateUpdated = DateTime.UtcNow;
        }
    }

    public class ProductImage
    {
        [Key]
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }

        [MaxLength(500)]
        public string Url { get; set; }                  // "/uploads/products/abc.jpg"

        [MaxLength(300)]
        public string Alt { get; set; }                  // description for screen readers / Google

        public int SortOrder { get; set; }               // 0 = cover photo
    }

    public class ProductVariant
    {
        [Key]
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }

        [MaxLength(100)]
        public string Label { get; set; }                // "Small", "Large"...

        [MaxLength(100)]
        public string Sku { get; set; }                  // optional stock code

        public bool InStock { get; set; } = true;
        public int StockQuantity { get; set; }           // used when the product has TrackStock on
        public int SortOrder { get; set; }
    }

    // One product can come in many colors; one color is used by many products.
    [Index(nameof(ProductId), nameof(ColorId), IsUnique = true)]
    public class ProductColorOption
    {
        [Key]
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }

        public Guid ColorId { get; set; }
        public virtual Color Color { get; set; }

        public bool InStock { get; set; } = true;
    }
}
