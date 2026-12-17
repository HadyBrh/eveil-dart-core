using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class Country : Entity<Country>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Name { get; set; }
        public string Code { get; set; }
        public string Code3 { get; set; }
        public string CodeNumeric { get; set; }
        public string CodePhone { get; set; }
        public string CodeCurrency { get; set; }
        public string Latitude { get; set; }
        public string Longitude { get; set; }
        public string ZipcodeFormat { get; set; }
        public string ZipcodeRegex { get; set; }
        public bool HasDts { get; set; }
        public bool DtsActive { get; set; }
        public DateTime? DtsStart { get; set; }
        public DateTime? DtsEnd { get; set; }
        public virtual List<State> States { get; set; }
        public virtual List<City> Cities { get; set; }
        public virtual List<Area> Areas { get; set; }
        public virtual List<ItemAddress> ItemAddresses { get; set; }
        public virtual List<CountrySetting> CountrySettings { get; set; }

        [ForeignKey("Currency")]
        public Guid DefaultCurrencyId { get; set; }
        public virtual Currency Currency { get; set; }

        [ForeignKey("Region")]
        public Guid RegionId { get; set; }
        public virtual Region Region { get; set; }

        [ForeignKey("TimeZone")]
        public Guid TimeZoneId { get; set; }
        public virtual Modules.TimeZone TimeZone { get; set; }

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Name;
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

        public override void Update(Country item)
        {
            this.Name = item.Name;
            this.Code = item.Code;
            this.Code3 = item.Code3;
            this.CodeNumeric = item.CodeNumeric;
            this.CodePhone = item.CodePhone;
            this.CodeCurrency = item.CodeCurrency;
            this.Latitude = item.Latitude;
            this.Longitude = item.Longitude;
            this.ZipcodeFormat = item.ZipcodeFormat;
            this.ZipcodeRegex = item.ZipcodeRegex;
            this.RegionId = item.RegionId;
            this.DefaultCurrencyId = item.DefaultCurrencyId;
            this.TimeZoneId = item.TimeZoneId;
            this.HasDts = item.HasDts;
            this.DtsActive = item.DtsActive;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
