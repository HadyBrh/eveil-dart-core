using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class NotificationObjectOutput : AbstractObjectOutput<Notification>
    {
        public override List<object> Web(List<Notification> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Notification item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Title,
                item.Body,
                item.DataJson,
                item.Topic,
                item.CreatedByUserId,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<Notification> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Notification item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Title,
                item.Body,
                item.DataJson,
                item.Topic,
            };
        }
    }
}
