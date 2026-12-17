using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class EntityPropertyDefinition : Entity<EntityPropertyDefinition>
    {
        [Key]
        public override Guid Id { get; set; }
        public string PropertyName { get; set; }
        public bool IsMultiLanguage { get; set; }


        [ForeignKey("EntityDefinition")]
        public Guid EntityDefinitionId { get; set; }
        public virtual EntityDefinition EntityDefinition { get; set; }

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

        public override void Update(EntityPropertyDefinition item)
        {
            this.PropertyName = item.PropertyName;
            this.IsMultiLanguage = item.IsMultiLanguage;
            this.EntityDefinitionId = item.EntityDefinitionId;
        }
    }
}
