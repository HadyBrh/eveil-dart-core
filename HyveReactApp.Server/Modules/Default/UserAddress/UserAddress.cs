using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class ItemAddress : Entity<ItemAddress>
    {
        [Key]
        public override Guid Id { get; set; }

        public string AddressTitle { get; set; }
        public string FullName { get; set; }
        public string PhoneNumber { get; set; }
        public string CountryCode { get; set; }
        public string PhoneNumberCode { get; set; }
        public string PhoneNumberWithCode { get; set; }
        public string AlternateFullName { get; set; }
        public string AlternatePhoneNumber { get; set; }
        public string AlternateCountryCode { get; set; }
        public string AlternatePhoneNumberCode { get; set; }
        public string AlternatePhoneNumberWithCode { get; set; }
        public string Street { get; set; }
        public string Building { get; set; }
        public string Floor { get; set; }
        public string Door { get; set; }
        public string PostalCode { get; set; }
        public bool IsDefault { get; set; }

        [ForeignKey("Country")]
        public Guid? CountryId { get; set; }
        public virtual Country Country { get; set; }
        
        public Guid ItemId { get; set; }

        [ForeignKey("State")]
        public Guid? StateId { get; set; }
        public virtual State State { get; set; }
        
        [ForeignKey("City")]
        public Guid? CityId { get; set; }
        public virtual City City { get; set; }

        [ForeignKey("Area")]
        public Guid? AreaId { get; set; }
        public virtual Area Area { get; set; }


        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.AddressTitle;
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

        public override void Update(ItemAddress item)
        {
            this.AddressTitle = item.AddressTitle;
            this.FullName = item.FullName;
            this.PhoneNumber = item.PhoneNumber;
            this.CountryCode = item.CountryCode;
            this.PhoneNumberCode = item.PhoneNumberCode;
            this.PhoneNumberWithCode = item.PhoneNumberWithCode;
            this.AlternateFullName = item.AlternateFullName;
            this.AlternatePhoneNumber = item.AlternatePhoneNumber;
            this.AlternateCountryCode = item.AlternateCountryCode;
            this.AlternatePhoneNumberCode = item.AlternatePhoneNumberCode;
            this.AlternatePhoneNumberWithCode = item.AlternatePhoneNumberWithCode;
            this.Street = item.Street;
            this.Building = item.Building;
            this.Floor = item.Floor;
            this.Door = item.Door;
            this.PostalCode = item.PostalCode;
            this.IsDefault = item.IsDefault;
            this.CountryId = item.CountryId;
            this.StateId = item.StateId;
            this.CityId = item.CityId;
            this.AreaId = item.AreaId;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
