using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class ColorObjectOutput : AbstractObjectOutput<Color>
    {
        public override List<object> Web(List<Color> items) => items?.Select(Web).ToList();

        public override object Web(Color item) => item == null ? null : new
        {
            item.Id,
            item.Name,
            item.NameAr,
            item.Hex,
            item.IsDeleted,
            item.IsDisabled,
            DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
        };

        public override List<object> Mobile(List<Color> items) => items?.Select(Mobile).ToList();

        public override object Mobile(Color item) => item == null ? null : new
        {
            item.Id,
            item.Name,
            item.NameAr,
            item.Hex,
        };
    }
}
