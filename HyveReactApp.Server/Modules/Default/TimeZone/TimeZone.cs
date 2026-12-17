using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    public class TimeZone : Entity<TimeZone>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public int OffsetSeconds { get; set; }
        public string OffsetTime { get; set; }
        public string Abbreviation { get; set; }
        public bool NegativeTime { get; set; }
        public bool DayLightSaving { get; set; }
        public string Cities { get; set; }
        public virtual List<Country> Countries { get; set; }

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

        public override void Update(TimeZone item)
        {
            this.Name = item.Name;
            this.Description = item.Description;
            this.OffsetSeconds = item.OffsetSeconds;
            this.OffsetTime = item.OffsetTime;
            this.Abbreviation = item.Abbreviation;
            this.NegativeTime = item.NegativeTime;
            this.DayLightSaving = item.DayLightSaving;
            this.Cities = item.Cities;
        }
    }
}
