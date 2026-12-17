using System.Net.Http.Json;

namespace HyveReactApp.Utilities
{
    // Sends text messages (verification codes, security alerts) to a phone number.
    //
    // Provider-neutral: plug in any SMS / WhatsApp gateway by setting appsettings
    //   "PhoneSender": { "Url": "https://my-gateway/send", "ApiKey": "..." }
    // The gateway receives POST { "to": "+9617...", "text": "..." } with header x-api-key.
    // Leave Url empty to disable phone messages — callers then fall back to e-mail where they can.
    public static class PhoneMessageUtility
    {
        private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(20) };

        public static bool IsConfigured(IConfiguration config) => !string.IsNullOrWhiteSpace(config["PhoneSender:Url"]);

        public static async Task<bool> SendAsync(IConfiguration config, string phoneNumberWithCode, string text, CancellationToken ct = default)
        {
            var url = config["PhoneSender:Url"];
            if (string.IsNullOrWhiteSpace(url) || string.IsNullOrWhiteSpace(phoneNumberWithCode)) return false;
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, url)
                {
                    Content = JsonContent.Create(new { to = phoneNumberWithCode.Trim(), text }),
                };
                var key = config["PhoneSender:ApiKey"];
                if (!string.IsNullOrWhiteSpace(key)) req.Headers.Add("x-api-key", key);
                using var res = await Http.SendAsync(req, ct);
                return res.IsSuccessStatusCode;
            }
            catch
            {
                return false;
            }
        }

        // A one-time code (sign-in, verification, password reset). textKey = a Languages/*.json key
        // with {app} and {code} placeholders.
        public static Task<bool> SendVerificationCodeAsync(IConfiguration config, string requestLang, string phoneNumberWithCode, string code, string textKey = "PHONE_VERIFY_CODE")
        {
            var appName = config["SettingName"] ?? "Hyve App";
            var text = LocalizationUtility.T(requestLang, textKey, new() { { "app", appName }, { "code", code } });
            if (HyveReactApp.Helpers.AppLinks.LoginLink() is string link)
            {
                var ar = (requestLang ?? "").StartsWith("ar", StringComparison.OrdinalIgnoreCase);
                text += "\n\n" + (ar ? $"فتح {appName}: " : $"Open {appName}: ") + link;
            }
            return SendAsync(config, phoneNumberWithCode, text);
        }
    }
}
