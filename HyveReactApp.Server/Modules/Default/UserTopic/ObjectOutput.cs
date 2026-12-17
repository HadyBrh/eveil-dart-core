using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class UserTopicObjectOutput : AbstractObjectOutput<UserTopic>
    {
        public override List<object> Web(List<UserTopic> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(UserTopic item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Topic,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
            };
        }

        public override List<object> Mobile(List<UserTopic> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(UserTopic item)
        {
            return item == null ? null : new
            {
                item.Id,
                item.Topic,
            };
        }
    }
}
