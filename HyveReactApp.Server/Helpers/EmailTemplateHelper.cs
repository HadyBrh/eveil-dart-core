using System.Text;
using HyveReactApp.Utilities;

namespace HyveReactApp.Helpers
{
    public static class EmailTemplateHelper
    {
        private const int CodeExpiryMinutes = 10;

        // Language-aware wrapper values (direction + <html lang>) shared by every email.
        private static bool IsRtl(string lang) => (lang ?? "").StartsWith("ar");

        // Builds the localized "verification / one-time login code" email (used for both
        // account email verification and login 2FA).
        public static string BuildVerificationEmail(string lang, string userName, string code, string appName)
        {
            return LoadTemplate("EmailVerification.html", CommonValues(lang, userName, code, appName, "EMAIL_VERIFY_TITLE", "EMAIL_VERIFY_INTRO", "EMAIL_VERIFY_PREHEADER"));
        }

        // Builds the localized "password reset code" email.
        public static string BuildPasswordResetEmail(string lang, string userName, string code, string appName)
        {
            return LoadTemplate("ForgotPassword.html", CommonValues(lang, userName, code, appName, "EMAIL_RESET_TITLE", "EMAIL_RESET_INTRO", "EMAIL_RESET_PREHEADER"));
        }

        private static Dictionary<string, string> CommonValues(string lang, string userName, string code, string appName, string titleKey, string introKey, string preheaderKey)
        {
            var year = DateTime.UtcNow.Year.ToString();
            return new Dictionary<string, string>
            {
                { "Dir", IsRtl(lang) ? "rtl" : "ltr" },
                { "Lang", IsRtl(lang) ? "ar" : "en" },
                { "Align", IsRtl(lang) ? "right" : "left" },
                { "AppName", appName },
                { "Preheader", LocalizationUtility.T(lang, preheaderKey, new() { { "app", appName } }) },
                { "Title", LocalizationUtility.T(lang, titleKey) },
                { "Greeting", LocalizationUtility.T(lang, "EMAIL_GREETING", new() { { "name", userName ?? "" } }) },
                { "Intro", LocalizationUtility.T(lang, introKey, new() { { "app", appName } }) },
                { "CodeLabel", LocalizationUtility.T(lang, "EMAIL_CODE_LABEL") },
                { "VerificationCode", code },
                { "Expires", LocalizationUtility.T(lang, "EMAIL_CODE_EXPIRES", new() { { "minutes", CodeExpiryMinutes.ToString() } }) },
                { "Ignore", LocalizationUtility.T(lang, "EMAIL_IGNORE") },
                { "Security", LocalizationUtility.T(lang, "EMAIL_SECURITY") },
                { "FooterRights", LocalizationUtility.T(lang, "EMAIL_FOOTER_RIGHTS", new() { { "year", year }, { "app", appName } }) },
                { "FooterAutomated", LocalizationUtility.T(lang, "EMAIL_FOOTER_AUTOMATED") },
            };
        }

        public static string LoadTemplate(
            string templateName,
            Dictionary<string, string> values)
        {
            var basePath = AppContext.BaseDirectory;
            var templatePath = Path.Combine(basePath, "EmailTemplates", templateName);

            if (!File.Exists(templatePath))
                throw new FileNotFoundException($"Email template not found: {templatePath}");

            var html = File.ReadAllText(templatePath, Encoding.UTF8);

            if (string.IsNullOrWhiteSpace(html))
                throw new Exception("Email template is empty.");

            foreach (var pair in values)
            {
                html = html.Replace($"{{{{{pair.Key}}}}}", pair.Value);
            }

            return html;
        }
    }

}
