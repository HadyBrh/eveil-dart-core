using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class EntityValue : Entity<EntityValue>
    {
        [Key]
        public override Guid Id { get; set; }
        public Guid EntityId { get; set; }

        [ForeignKey("EntityPropertyDefinition")]
        public Guid EntityPropertyDefinitionId { get; set; }
        public virtual EntityPropertyDefinition EntityPropertyDefinition { get; set; }

        [ForeignKey("Language")]
        public Guid LanguageId { get; set; }
        public virtual Language Language { get; set; }

        public string Value { get; set; }

        public override object CloneAsObject()
        {
            return new EntityValue
            {
                Id = this.Id,
                EntityId = this.EntityId,
                EntityPropertyDefinitionId = this.EntityPropertyDefinitionId,
                LanguageId = this.LanguageId,
                Value = this.Value
            };
        }

        public override string GetDisplay() => Value;

        public override Guid GetId() => Id;

        public override void Initialize()
        {
            base.Initialize();
        }

        public override void SetId()
        {
            Id = Guid.NewGuid();
        }

        public override void Update(EntityValue item)
        {
            this.Value = item.Value;
        }
    }
}
