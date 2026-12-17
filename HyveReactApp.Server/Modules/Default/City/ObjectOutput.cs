using HyveReactApp.Models;
using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class CityObjectOutput : AbstractObjectOutput<City>
    {
        public override List<object> Web(List<City> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(City item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Latitude,
                item.Longitude,
                item.CountryId,
                item.StateId,
                CountryName = item.Country.Name,
                StateName = item.State.Name,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<City> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(City item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
