using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // A customer's review of a product: stars, a few words and (optionally) a photo.
    //
    // New reviews arrive HIDDEN (IsDisabled = true). Nothing appears on the shop until the
    // admin switches it on in Dashboard → Store → Reviews, so spam never reaches the site.
    [Index(nameof(ProductId))]
    public class ProductReview : Entity<ProductReview>
    {
        [Key]
        public override Guid Id { get; set; }

        public Guid ProductId { get; set; }
        public virtual Product Product { get; set; }

        [MaxLength(60)]
        public string Name { get; set; }               // shown as written ("Rania K.")

        public int Rating { get; set; }                // 1 to 5 stars

        [MaxLength(1500)]
        public string Text { get; set; }

        [MaxLength(500)]
        public string PhotoUrl { get; set; }           // "/uploads/reviews/ab12….webp" or empty

        public Guid? UserId { get; set; }              // set when the customer was signed in
        public bool VerifiedBuyer { get; set; }        // they have a delivered order with this product

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Name;

        public override void SetId() => throw new NotImplementedException();

        public override void Update(ProductReview item)
        {
            Name = item.Name;
            Rating = item.Rating;
            Text = item.Text;
            DateUpdated = DateTime.UtcNow;
        }
    }
}
