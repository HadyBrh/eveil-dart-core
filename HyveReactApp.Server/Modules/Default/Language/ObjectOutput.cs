using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class LanguageObjectOutput : AbstractObjectOutput<Language>
    {
        public override List<object> Web(List<Language> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Language item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Code,
                item.LongCode,
                item.IsDeleted,
                item.IsDisabled,
            };
        }

        public override List<object> Mobile(List<Language> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Language item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
