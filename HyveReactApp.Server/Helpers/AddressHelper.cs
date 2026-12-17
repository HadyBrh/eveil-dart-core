using HyveReactApp.Modules;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace HyveReactApp.Helpers
{
    public class AddressFormatOptions
    {

        public bool IncludeCountry { get; set; } = true;
        public bool IncludeState { get; set; } = true;
        public bool IncludeCity { get; set; } = true;
        public bool IncludeArea { get; set; } = true;
        public bool IncludeStreet { get; set; } = true;
        public bool IncludeBuilding { get; set; } = true;
        public bool IncludeFloor { get; set; } = false;
        public bool IncludeDoor { get; set; } = false;
        public bool IncludePostalCode { get; set; } = false;

        /// If true → missing fields invalidate the address
        public bool AllFieldsRequired { get; set; } = false;
    }

    public static class AddressHelper
    {
        public static async Task<List<NominatimResult>> IsValidAddressAsync(string address)
        {
            using var client = new HttpClient();
            var url = $"https://nominatim.openstreetmap.org/search?q={Uri.EscapeDataString(address)}&format=json";

            client.DefaultRequestHeaders.UserAgent.TryParseAdd("HyveReactApp");

            var response = await client.GetAsync(url);
            if (!response.IsSuccessStatusCode) return null;

            var json = await response.Content.ReadAsStringAsync();
            var options = new JsonSerializerOptions();
            var results = JsonSerializer.Deserialize<List<NominatimResult>>(json, options);
            return results;
        }

        public class NominatimResult
        {
            [JsonPropertyName("display_name")]
            public string DisplayName { get; set; }

            [JsonPropertyName("name")]
            public string Name { get; set; }

            [JsonPropertyName("lat")]
            public string Lat { get; set; }

            [JsonPropertyName("lon")]
            public string Lon { get; set; }
        }



        public static string BuildFormattedAddress(ItemAddress address, AddressFormatOptions options, out List<string> missingFields)
        {
            var localMissingFields = new List<string>();

            if (address == null)
            {
                localMissingFields.Add("Address is null");
                missingFields = localMissingFields;
                return null;
            }

            var parts = new List<string>();

            void Add(string value, string fieldName)
            {
                if (!string.IsNullOrWhiteSpace(value))
                {
                    parts.Add(value.Trim());
                }
                else if (options.AllFieldsRequired)
                {
                    localMissingFields.Add(fieldName);
                }
            }

            if (options.IncludeStreet) Add(address.Street, nameof(address.Street));
            if (options.IncludeBuilding) Add(address.Building, nameof(address.Building));
            if (options.IncludeFloor) Add(address.Floor, nameof(address.Floor));
            if (options.IncludeDoor) Add(address.Door, nameof(address.Door));
            if (options.IncludeArea) Add(address.Area?.Name, nameof(address.Area));
            if (options.IncludeCity) Add(address.City?.Name, nameof(address.City));
            if (options.IncludeState) Add(address.State?.Name, nameof(address.State));
            if (options.IncludePostalCode) Add(address.PostalCode, nameof(address.PostalCode));
            if (options.IncludeCountry) Add(address.Country?.Name, nameof(address.Country));

            missingFields = localMissingFields;
            return string.Join(", ", parts);
        }

    }
}
