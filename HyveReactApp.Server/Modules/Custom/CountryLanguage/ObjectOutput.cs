using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class CountryLanguageObjectOutput : AbstractObjectOutput<CountryLanguage>
    {
        public override List<object> Web(List<CountryLanguage> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(CountryLanguage item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.CountrySettingId,
                item.LanguageId,
                item.IsDefault,
                item.IsDeleted,
                item.IsDisabled,
                item.DateCreated
            };
        }

        public override List<object> Mobile(List<CountryLanguage> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(CountryLanguage item)
        {
            return item == null ? null : new
            {
                item.Id,
            };
        }
    }
}
