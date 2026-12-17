using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class DeviceInfoObjectOutput : AbstractObjectOutput<DeviceInfo>
    {
        public override List<object> Web(List<DeviceInfo> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(DeviceInfo item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                item.DeviceId,
                item.UserId,
                item.Model,
                item.Manufacturer,
                item.Version,
                item.Platform,
                item.Type,
                item.Token,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<DeviceInfo> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(DeviceInfo item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Name,
            };
        }
    }
}
