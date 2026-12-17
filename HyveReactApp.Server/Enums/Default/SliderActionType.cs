using System.ComponentModel;

namespace HyveReactApp.Enums
{
    public enum SliderActionType
    {
        [Description("None")]
        None = 0,
        [Description("Category")]
        Category = 1,
        [Description("Product")]
        Product = 2,
        [Description("ProductList")]
        ProductList = 3,
        [Description("CMSPage")]
        CMSPage = 4,
        [Description("ExternalUrl")]
        ExternalUrl = 5,
    }
}
