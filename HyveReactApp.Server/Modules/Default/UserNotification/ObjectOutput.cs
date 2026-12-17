using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class UserNotificationObjectOutput : AbstractObjectOutput<UserNotification>
    {
        public override List<object> Web(List<UserNotification> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(UserNotification item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.IsRead,
                ReadAt = HyveReactApp.Utilities.DateTimeUtility.Local(item.ReadAt),
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<UserNotification> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(UserNotification item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.IsRead,
                ReadAt = HyveReactApp.Utilities.DateTimeUtility.Local(item.ReadAt),
            };
        }
    }
}
