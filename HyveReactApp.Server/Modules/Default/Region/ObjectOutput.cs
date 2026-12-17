using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class RegionObjectOutput : AbstractObjectOutput<Region>
    {
        public override List<object> Web(List<Region> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Region item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.IsDeleted,
                item.IsDisabled,
                item.DateCreated
            };
        }

        public override List<object> Mobile(List<Region> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Region item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
