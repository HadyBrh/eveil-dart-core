namespace HyveReactApp.Utilities
{
    public static class TranslationUtility
    {
        /// <summary>
        /// Returns a translated property value for the given language.
        ///     translations = Dictionary<PropertyName, Dictionary<LanguageId, Value>>
        /// </summary>
        public static string GetTranslatedValue(
            Dictionary<string, Dictionary<Guid, string>> translations,
            string propertyName,
            Guid? langId,
            string fallbackValue)
        {
            if (translations == null || langId == null)
                return fallbackValue;

            if (!translations.ContainsKey(propertyName))
                return fallbackValue;

            var propertyLangs = translations[propertyName];

            if (propertyLangs.ContainsKey(langId.Value))
                return propertyLangs[langId.Value];

            return fallbackValue;
        }
    }
}
