using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // One square in the "Follow us on Instagram" strip on the home page.
    //
    // Instagram no longer lets small shops pull their feed automatically without a
    // Facebook developer app, so the admin picks the posts: upload the photo, paste the post's link.
    public class InstagramPost : Entity<InstagramPost>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(500)]
        public string ImageUrl { get; set; }           // "/uploads/instagram/ab12….webp"

        [MaxLength(500)]
        public string PostUrl { get; set; }            // "https://www.instagram.com/p/…"

        [MaxLength(300)]
        public string Caption { get; set; }            // short description (for screen readers)

        public int SortOrder { get; set; }             // lower = shown first

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Caption ?? PostUrl;

        public override void SetId() => throw new NotImplementedException();

        public override void Update(InstagramPost item)
        {
            ImageUrl = item.ImageUrl;
            PostUrl = item.PostUrl;
            Caption = item.Caption;
            SortOrder = item.SortOrder;
            DateUpdated = DateTime.UtcNow;
        }
    }
}
