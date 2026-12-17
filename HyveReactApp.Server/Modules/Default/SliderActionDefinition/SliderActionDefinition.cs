using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    public class SliderActionDefinition : Entity<SliderActionDefinition>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Name { get; set; }
        public string TargetEntity { get; set; }
        public bool RequiresEntity { get; set; }
        public bool RequiresUrl { get; set; }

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

        public override void Update(SliderActionDefinition item)
        {
            this.Name = item.Name;
            this.TargetEntity = item.TargetEntity;
            this.RequiresEntity = item.RequiresEntity;
            this.RequiresUrl = item.RequiresUrl;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
