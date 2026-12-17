using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class CountrySetting : Entity<CountrySetting>
    {
        [Key]
        public override Guid Id { get; set; }

        [ForeignKey("Country")]
        public Guid CountryId { get; set; }
        public virtual Country Country { get; set; }

        public virtual List<CountryLanguage> CountryLanguages { get; set; }

        [NotMapped]
        public List<Guid> LanguageIds { get; set; }

        [NotMapped]
        public Guid DefaultLanguageId { get; set; }

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Id.ToString();
        }

        public override Guid GetId()
        {
            return base.GetId();
        }

        public override void Initialize()
        {
            base.Initialize();
        }

        public override void SetId()
        {
            throw new NotImplementedException();
        }

        public override void Update(CountrySetting item)
        {
            this.CountryId = item.CountryId;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
