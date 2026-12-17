using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class CountrySettingObjectOutput : AbstractObjectOutput<CountrySetting>
    {
        public override List<object> Web(List<CountrySetting> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(CountrySetting item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.CountryId,
                CountryName = item?.Country.Name,
                DefaultLanguageId = item.CountryLanguages != null ? item.CountryLanguages.Where(u => u.IsDefault).Select(u => u.LanguageId).FirstOrDefault() : Guid.Empty,
                LanguageIds = item.CountryLanguages != null ? item.CountryLanguages.Select(u => u.LanguageId) : [],
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<CountrySetting> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(CountrySetting item)
        {
            return item == null ? null : new
            {
                item.Id,
            };
        }
    }
}
