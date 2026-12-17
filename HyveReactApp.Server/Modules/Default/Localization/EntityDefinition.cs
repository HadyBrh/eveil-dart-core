using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class EntityDefinition : Entity<EntityDefinition>
    {
        [Key]
        public override Guid Id { get; set; }
        public string EntityName { get; set; }
        public bool IsMultiLanguage { get; set; }

        public virtual List<EntityPropertyDefinition> EntityPropertyDefinitions { get; set; }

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

        public override void Update(EntityDefinition item)
        {
            this.EntityName = item.EntityName;
            this.IsMultiLanguage = item.IsMultiLanguage;
        }
    }
}
