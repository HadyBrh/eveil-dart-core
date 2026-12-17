using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class State : Entity<State>
    {
        [Key]
        public override Guid Id { get; set; }

        public string Name { get; set; }
        public string Code { get; set; }
        public string Latitude { get; set; }
        public string Longitude { get; set; }
        public virtual List<City> Cities { get; set; }
        public virtual List<Area> Areas { get; set; }
        public virtual List<ItemAddress> ItemAddresses { get; set; }

        [ForeignKey("Country")]
        public Guid CountryId { get; set; }

        public virtual Country Country { get; set; }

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

        public override void Update(State item)
        {
            this.Name = item.Name;
            this.Code = item.Code;
            this.CountryId = item.CountryId;
            this.Latitude = item.Latitude;
            this.Longitude = item.Longitude;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
