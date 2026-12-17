using HyveReactApp.Models;
using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class AreaObjectOutput : AbstractObjectOutput<Area>
    {
        public override List<object> Web(List<Area> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Area item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Latitude,
                item.Longitude,
                item.CountryId,
                item.StateId,
                item.CityId,
                CountryName = item.Country.Name,
                StateName = item.State.Name,
                CityName = item.City.Name,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<Area> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Area item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
