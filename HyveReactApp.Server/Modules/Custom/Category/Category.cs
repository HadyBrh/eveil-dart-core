using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // One product category (e.g. "Vases", "Wall Art").
    // Each property below becomes a column in the "Categories" table.
    // Id, DateCreated, IsDeleted, IsDisabled... come for free from Entity<T>.
    public class Category : Entity<Category>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(200)]
        public string Name { get; set; }       // shown to shoppers ("Name" also makes the admin search box work)

        [MaxLength(200)]
        public string Slug { get; set; }       // used in links: /products?category=wall-art

        [MaxLength(200)]
        public string NameAr { get; set; }     // Arabic name for the Arabic shop (optional — English is shown when empty)

        public int SortOrder { get; set; }     // lower number = shown first in the shop menu

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Name;

        public override void SetId() => throw new NotImplementedException();

        // Called when the admin saves the edit form: copy only the fields the form edits.
        public override void Update(Category item)
        {
            Name = item.Name;
            Slug = item.Slug;
            NameAr = item.NameAr;
            SortOrder = item.SortOrder;
            DateUpdated = DateTime.UtcNow;
        }
    }
}
