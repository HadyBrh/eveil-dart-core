using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class CountryObjectOutput : AbstractObjectOutput<Country>
    {
        public override List<object> Web(List<Country> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Country item)
        {
            return item == null ? null : new
            {
                item.Id,
                //item.Name,
                Name = TranslationUtility.GetTranslatedValue(item.Translations, nameof(Country.Name), CurrentLangId, item.Name),
                item.Code,
                item.Code3,
                item.CodeCurrency,
                item.CodePhone,
                item.CodeNumeric,
                item.ZipcodeFormat,
                item.ZipcodeRegex,
                item.Latitude,
                item.Longitude,
                item.HasDts,
                item.DtsActive,
                item.DtsStart,
                item.DtsEnd,
                item.DefaultCurrencyId,
                CurrencyName = item.Currency?.Name,
                item.RegionId,
                RegionName = item.Region?.Name,
                item.TimeZoneId,
                TimeZoneName = item.TimeZone?.Name,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
                item.Translations,
            };
        }

        public override List<object> Mobile(List<Country> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Country item)
        {
            return item == null ? null : new
            {
                item.Id,
                //item.Name,
                Name = TranslationUtility.GetTranslatedValue(item.Translations, nameof(Country.Name), CurrentLangId, item.Name),
                item.CodePhone,
                Currency = item.Currency?.Code,
            };
        }
    }
}
