using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    public class Region : Entity<Region>
    {
        [Key]
        public override Guid Id { get; set; }
        public string Name { get; set; }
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

        public override void Update(Region item)
        {
            this.Name = item.Name;
        }
    }
}
