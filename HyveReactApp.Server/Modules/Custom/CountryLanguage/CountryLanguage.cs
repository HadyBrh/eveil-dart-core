using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class CountryLanguage : Entity<CountryLanguage>
    {
        [Key]
        public override Guid Id { get; set; }
        public bool IsDefault { get; set; }

        [ForeignKey("CountrySetting")]
        public Guid CountrySettingId { get; set; }
        public virtual CountrySetting CountrySetting { get; set; }

        [ForeignKey("Language")]
        public Guid LanguageId { get; set; }
        public virtual Language Language { get; set; }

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

        public override void Update(CountryLanguage item)
        {
            this.CountrySettingId = item.CountrySettingId;
            this.LanguageId = item.LanguageId;
            this.IsDefault = item.IsDefault;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
