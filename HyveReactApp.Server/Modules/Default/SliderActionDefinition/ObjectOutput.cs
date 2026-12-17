using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class SliderActionDefinitionObjectOutput : AbstractObjectOutput<SliderActionDefinition>
    {
        public override List<object> Web(List<SliderActionDefinition> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(SliderActionDefinition item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.TargetEntity,
                item.RequiresEntity,
                item.RequiresUrl,
                item.IsDeleted,
                item.IsDisabled,
                item.DateCreated
            };
        }

        public override List<object> Mobile(List<SliderActionDefinition> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(SliderActionDefinition item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
