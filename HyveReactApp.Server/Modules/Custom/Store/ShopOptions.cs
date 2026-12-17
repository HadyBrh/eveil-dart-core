namespace HyveReactApp.Modules
{
    /*
      Shop settings from appsettings.json → "Shop": { ... }

        "Shop": {
          "WhatsappNumber": "96170174697",
          "DeliveryFee": 3,            // $ added to every order (0 = free delivery)
          "FreeDeliveryFrom": 100,     // orders of at least this much (after discount) ship free; 0 = never
          "GoogleAnalyticsId": "G-…",  // empty = no Google Analytics
          "MetaPixelId": ""            // empty = no Meta (Facebook / Instagram) Pixel
        }

      Restart the server after changing them.
    */
    public class ShopOptions
    {
        public string WhatsappNumber { get; set; }
        public decimal DeliveryFee { get; set; }
        public decimal FreeDeliveryFrom { get; set; }
        public string GoogleAnalyticsId { get; set; }
        public string MetaPixelId { get; set; }

        // The fee for an order whose items cost `amount` (after any discount).
        public decimal FeeFor(decimal amount) =>
            DeliveryFee <= 0 || (FreeDeliveryFrom > 0 && amount >= FreeDeliveryFrom) ? 0 : DeliveryFee;
    }
}
