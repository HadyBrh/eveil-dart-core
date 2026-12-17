using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // A color a product can come in (e.g. "Walnut" = #5C3D2E).
    // Products will link to colors later (Phase 4).
    public class Color : Entity<Color>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(100)]
        public string Name { get; set; }

        [MaxLength(100)]
        public string NameAr { get; set; }     // Arabic name for the Arabic shop (optional — English is shown when empty)

        [MaxLength(7)]
        public string Hex { get; set; }        // always stored as "#RRGGBB", upper-case

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Name;

        public override void SetId() => throw new NotImplementedException();

        public override void Update(Color item)
        {
            Name = item.Name;
            Hex = item.Hex;
            NameAr = item.NameAr;
            DateUpdated = DateTime.UtcNow;
        }
    }
}
