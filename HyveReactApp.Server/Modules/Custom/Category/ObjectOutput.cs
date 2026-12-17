using HyveReactApp.ObjectOutputs;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    // Decides exactly which fields are sent to the browser (never send more than needed).
    public class CategoryObjectOutput : AbstractObjectOutput<Category>
    {
        public override List<object> Web(List<Category> items) => items?.Select(Web).ToList();

        // Admin dashboard
        public override object Web(Category item) => item == null ? null : new
        {
            item.Id,
            item.Name,
            item.NameAr,
            item.Slug,
            item.SortOrder,
            item.IsDeleted,
            item.IsDisabled,
            DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(item.DateCreated, "yyyy-MM-dd hh:mm tt"),
        };

        public override List<object> Mobile(List<Category> items) => items?.Select(Mobile).ToList();

        // Public shop / mobile app: only what a shopper needs
        public override object Mobile(Category item) => item == null ? null : new
        {
            item.Id,
            item.Name,
            item.NameAr,
            item.Slug,
        };
    }
}
