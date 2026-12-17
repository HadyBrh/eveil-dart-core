using System.Text.Json;

namespace HyveReactApp.Utilities
{
    public static class LocalizationUtility
    {
        private static readonly string BasePath = Path.Combine(Directory.GetCurrentDirectory(), "Languages");

        public static Dictionary<string, string> LoadLanguage(string langCode)
        {
            string file = Path.Combine(BasePath, $"{langCode}.json");

            if (!File.Exists(file))
                file = Path.Combine(BasePath, "en.json");

            string json = File.ReadAllText(file);
            return JsonSerializer.Deserialize<Dictionary<string, string>>(json);
        }

        public static string T(string langCode, string key)
        {
            var dict = LoadLanguage(langCode);
            return dict.ContainsKey(key) ? dict[key] : key;
        }

        public static string T(string langCode, string key, Dictionary<string, string> values)
        {
            var result = T(langCode, key);

            foreach (var pair in values)
            {
                result = result.Replace($"{{{pair.Key}}}", pair.Value);
            }

            return result;
        }
    }
}
