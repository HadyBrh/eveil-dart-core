using HyveReactApp.ObjectOutputs;

namespace HyveReactApp.Modules
{
    public class SliderObjectOutput : AbstractObjectOutput<Slider>
    {
        SliderItemObjectOutput ItemObjectOutput = new SliderItemObjectOutput();
        public override List<object> Web(List<Slider> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(Slider item)
        {
            ItemObjectOutput.CurrentLangId = CurrentLangId;
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                Position = item.Position.ToString(),
                Platform = item.Platform.ToString(),
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = HyveReactApp.Utilities.DateTimeUtility.Local(item.DateCreated),
                Items = ItemObjectOutput.Web(item.Items.Where(u => !u.IsDeleted && !u.IsDisabled).OrderBy(u => u.Index).ToList()),
            };
        }

        public override List<object> Mobile(List<Slider> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(Slider item)
        {
            ItemObjectOutput.CurrentLangId = CurrentLangId;
            return item == null ? null : new
            {
                item.Id,
                item.Name,
                Items = ItemObjectOutput.Mobile(item.Items.Where(u => !u.IsDeleted && !u.IsDisabled && u.IsActive).OrderBy(u => u.Index).ToList()),
            };
        }
    }
}
