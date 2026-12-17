using HyveReactApp.Enums;
using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    public class Slider : Entity<Slider>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Name { get; set; }
        public SliderPosition Position { get; set; }
        public SliderPlatform Platform { get; set; }

        public virtual List<SliderItem> Items { get; set; }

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

        public override void Update(Slider item)
        {
            this.Name = item.Name;
            this.Position = item.Position;
            this.Platform = item.Platform;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
