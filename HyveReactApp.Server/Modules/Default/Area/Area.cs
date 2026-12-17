using System.ComponentModel.DataAnnotations.Schema;
using System.ComponentModel.DataAnnotations;
using HyveReactApp.Models;

namespace HyveReactApp.Modules
{
    public class Area : Entity<Area>
    {
        [Key]
        public override Guid Id { get; set; }

        public string Name { get; set; }
        public string Latitude { get; set; }
        public string Longitude { get; set; }
        public virtual List<ItemAddress> ItemAddresses { get; set; }

        [ForeignKey("Country")]
        public Guid CountryId { get; set; }

        public virtual Country Country { get; set; }

        [ForeignKey("State")]
        public Guid StateId { get; set; }

        public virtual State State { get; set; }

        [ForeignKey("City")]
        public Guid CityId { get; set; }

        public virtual City City { get; set; }

        [NotMapped]
        public string CountryName { get; set; }
        [NotMapped]
        public string StateName { get; set; }
        [NotMapped]
        public string CityName { get; set; }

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

        public override void Update(Area item)
        {
            this.Name = item.Name;
            this.Latitude = item.Latitude;
            this.Longitude = item.Longitude;
            this.CountryId = item.CountryId;
            this.StateId = item.StateId;
            this.CityId = item.CityId;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
