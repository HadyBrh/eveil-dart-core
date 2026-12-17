using HyveReactApp.Models;
using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class CurrencyObjectOutput : AbstractObjectOutput<Currency>
    {
        public override List<object> Web(List<Currency> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Currency item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.Code,
                item.Symbol,
                item.ToUSDRate,
                item.IsMain,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<Currency> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Currency item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
