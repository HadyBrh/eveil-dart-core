using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class StateObjectOutput : AbstractObjectOutput<State>
    {
        public override List<object> Web(List<State> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(State item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Code,
                item.CountryId,
                CountryName = item?.Country.Name,
                item.Latitude,
                item.Longitude,
                item.IsDeleted,
                item.IsDisabled,
                item.DateCreated
            };
        }

        public override List<object> Mobile(List<State> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(State item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
