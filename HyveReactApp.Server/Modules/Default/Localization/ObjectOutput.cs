using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class EntityDefinitionObjectOutput : AbstractObjectOutput<EntityDefinition>
    {
        public override List<object> Web(List<EntityDefinition> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(EntityDefinition item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.EntityName,
                item.IsMultiLanguage,
                item.IsDeleted,
                item.IsDisabled,
                item.DateCreated
            };
        }

        public override List<object> Mobile(List<EntityDefinition> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(EntityDefinition item)
        {
            return item == null ? null : new
            {
                item.Id,
            };
        }
    }
}
