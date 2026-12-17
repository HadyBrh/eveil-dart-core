using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    public class SliderItemObjectOutput : AbstractObjectOutput<SliderItem>
    {
        public override List<object> Web(List<SliderItem> items)
        {
            return (items != null) ? items.Select(item => Web(item)).ToList() : null;
        }

        public override object Web(SliderItem item)
        {
            return item == null ? null : new
            {
                item.Id,
                Title = TranslationUtility.GetTranslatedValue(item.Translations, nameof(SliderItem.Title), CurrentLangId, item.Title),
                SubTitle = TranslationUtility.GetTranslatedValue(item.Translations, nameof(SliderItem.SubTitle), CurrentLangId, item.SubTitle),
                ButtonText = TranslationUtility.GetTranslatedValue(item.Translations, nameof(SliderItem.ButtonText), CurrentLangId, item.ButtonText),
                item.SliderId,
                item.Image,
                item.SliderActionDefinitionId,
                item.ActionEntityId,
                item.ActionUrl,
                ItemType = item.ItemType.ToString(),
                item.StartDate,
                item.EndDate,
                item.IsActive,
                item.Index,
                item.IsDeleted,
                item.IsDisabled,
                DateCreated = HyveReactApp.Utilities.DateTimeUtility.Local(item.DateCreated),
                item.Translations,
            };
        }

        public override List<object> Mobile(List<SliderItem> items)
        {
            return (items != null) ? items.Select(item => Mobile(item)).ToList() : null;
        }

        public override object Mobile(SliderItem item)
        {
            return item == null ? null : new
            {
                item.Id,
                Title = TranslationUtility.GetTranslatedValue(item.Translations, nameof(SliderItem.Title), CurrentLangId, item.Title),
                SubTitle = TranslationUtility.GetTranslatedValue(item.Translations, nameof(SliderItem.SubTitle), CurrentLangId, item.SubTitle),
                ButtonText = TranslationUtility.GetTranslatedValue(item.Translations, nameof(SliderItem.ButtonText), CurrentLangId, item.ButtonText),
                item.Image,
            };
        }
    }
}
