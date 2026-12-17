using HyveReactApp.Utilities;
using System.Net;
using System.Threading.Channels;

namespace HyveReactApp.Helpers
{
    // Links back into the web app (used in e-mails / phone messages).
    public static class AppLinks
    {
        // appsettings "AppUrl" (set in Program.cs).
        public static string FallbackAppUrl { get; set; }
        // The address the app is opened from, seen on API requests (see Program.cs) — used
        // when neither Settings → Website address nor AppUrl is set, so links always work.
        public static string DetectedAppUrl { get; set; }

        // Where the link address comes from: settings | appsettings | detected | null.
        public static (string Url, string Source) BaseUrlInfo()
        {
            var url = SiteSettingCache.GetSetting()?.PublicUrl;
            var source = "settings";
            if (string.IsNullOrWhiteSpace(url)) { url = FallbackAppUrl; source = "appsettings"; }
            if (string.IsNullOrWhiteSpace(url)) { url = DetectedAppUrl; source = "detected"; }
            if (string.IsNullOrWhiteSpace(url)) return (null, null);
            url = url.Trim().TrimEnd('/');
            return (url.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? url : "https://" + url, source);
        }

        // The app's public address ("https://app.com"), or null when none is known (no links then).
        public static string BaseUrl() => BaseUrlInfo().Url;

        // Remembers the web app's address from a browser request (Origin / Referer).
        public static void Detect(HttpRequest req)
        {
            try
            {
                string origin = req.Headers.Origin.ToString();
                if (string.IsNullOrWhiteSpace(origin) && Uri.TryCreate(req.Headers.Referer.ToString(), UriKind.Absolute, out var r))
                    origin = r.GetLeftPart(UriPartial.Authority);
                // Browser requests only (Origin / Referer): a mobile app or server call would give the API's own host.
                if (string.IsNullOrWhiteSpace(origin)) return;
                if (Uri.TryCreate(origin, UriKind.Absolute, out var u) && (u.Scheme == "http" || u.Scheme == "https"))
                    DetectedAppUrl = u.GetLeftPart(UriPartial.Authority);
            }
            catch { /* never break a request */ }
        }

        public static string Link(string path) => BaseUrl() is string b ? b + "/" + (path ?? "").TrimStart('/') : null;
        public static string LoginLink() => Link("login");
        public static string OpenAppLabel(string lang, string app) => IsArabic(lang) ? $"فتح {app}" : $"Open {app}";

        public static bool IsArabic(string lang) => (lang ?? "").StartsWith("ar", StringComparison.OrdinalIgnoreCase);
    }

    // One security message to an account owner (new sign-in, lockout, contact change, ...).
    public class SecurityAlert
    {
        public string ToEmail { get; set; }
        public string ToPhone { get; set; }
        public string Language { get; set; }
        public string Subject { get; set; }
        public string Body { get; set; }
        public string LinkUrl { get; set; }
        public string LinkLabel { get; set; }
    }

    // Security alerts are queued in memory and sent in the background by AccountMaintenanceService
    // (e-mail, plus a phone message when PhoneSender is configured), so the request that triggered
    // them never waits on, or fails because of, a mail server.
    public static class SecurityAlerts
    {
        // Language of the alerts: appsettings "DefaultLanguage" (en | ar), set in Program.cs.
        public static string DefaultLanguage { get; set; } = "en";

        private static readonly Channel<SecurityAlert> Queue = Channel.CreateBounded<SecurityAlert>(
            new BoundedChannelOptions(5000) { FullMode = BoundedChannelFullMode.DropOldest });

        internal static ChannelReader<SecurityAlert> Reader => Queue.Reader;

        public static string Lang() => AppLinks.IsArabic(DefaultLanguage) ? "ar" : "en";

        public static void Enqueue(SecurityAlert alert)
        {
            if (alert == null || (string.IsNullOrWhiteSpace(alert.ToEmail) && string.IsNullOrWhiteSpace(alert.ToPhone))) return;
            Queue.Writer.TryWrite(alert);
        }

        // Plain text → simple e-mail HTML (*bold*, line breaks, direction, optional button).
        public static string EmailHtml(string body, string lang, string linkUrl = null, string linkLabel = null)
        {
            bool ar = AppLinks.IsArabic(lang);
            var text = (body ?? "").Replace("\r\n", "\n");
            if (!string.IsNullOrWhiteSpace(linkUrl))
            {
                text = string.Join("\n", text.Split('\n').Where(l => !l.Contains(linkUrl, StringComparison.OrdinalIgnoreCase)));
                text = System.Text.RegularExpressions.Regex.Replace(text, @"\n{3,}", "\n\n").Trim();
            }
            var html = WebUtility.HtmlEncode(text);
            html = System.Text.RegularExpressions.Regex.Replace(html, @"\*([^*\n]+)\*", "<b>$1</b>");
            html = System.Text.RegularExpressions.Regex.Replace(html, @"(https?://[^\s<]+)", "<a href=\"$1\" style=\"color:#2563eb\">$1</a>");
            html = html.Replace("\n", "<br>");
            var button = string.IsNullOrWhiteSpace(linkUrl) ? "" :
                $"<div style=\"margin-top:22px;text-align:{(ar ? "right" : "left")}\"><a href=\"{WebUtility.HtmlEncode(linkUrl)}\" " +
                "style=\"display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px\">" +
                $"{WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(linkLabel) ? linkUrl : linkLabel)}</a></div>";
            return $"<!doctype html><html lang=\"{(ar ? "ar" : "en")}\" dir=\"{(ar ? "rtl" : "ltr")}\"><body style=\"margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,'Segoe UI',Roboto,Tahoma,Arial,sans-serif\">" +
                   $"<div style=\"max-width:560px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:24px;font-size:15px;line-height:1.6;color:#18181b;text-align:{(ar ? "right" : "left")}\">{html}{button}</div></body></html>";
        }

        internal static async Task DeliverAsync(IServiceProvider sp, SecurityAlert a, CancellationToken ct)
        {
            if (!string.IsNullOrWhiteSpace(a.ToEmail))
            {
                var mailer = sp.GetRequiredService<IEmailUtility>();
                await mailer.SendAsync(a.ToEmail, a.Subject, EmailHtml(a.Body, a.Language, a.LinkUrl, a.LinkLabel));
            }
            if (!string.IsNullOrWhiteSpace(a.ToPhone))
            {
                var config = sp.GetRequiredService<IConfiguration>();
                if (PhoneMessageUtility.IsConfigured(config))
                {
                    var text = a.Body;
                    if (!string.IsNullOrWhiteSpace(a.LinkUrl) && !text.Contains(a.LinkUrl)) text += $"\n\n{a.LinkLabel}: {a.LinkUrl}";
                    await PhoneMessageUtility.SendAsync(config, a.ToPhone, text, ct);
                }
            }
        }
    }

    // Background work for account security:
    //  - sends queued SecurityAlerts
    //  - applies e-mail / phone changes and password changes whose hold period has passed
    public class AccountMaintenanceService : BackgroundService
    {
        private static readonly TimeSpan Tick = TimeSpan.FromSeconds(30);
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<AccountMaintenanceService> _log;

        public AccountMaintenanceService(IServiceScopeFactory scopes, ILogger<AccountMaintenanceService> log)
        {
            _scopes = scopes;
            _log = log;
        }

        protected override Task ExecuteAsync(CancellationToken stop) =>
            Task.WhenAll(SendAlertsAsync(stop), ApplyHoldsAsync(stop));

        private async Task SendAlertsAsync(CancellationToken stop)
        {
            try
            {
                await foreach (var alert in SecurityAlerts.Reader.ReadAllAsync(stop))
                {
                    try
                    {
                        using var scope = _scopes.CreateScope();
                        await SecurityAlerts.DeliverAsync(scope.ServiceProvider, alert, stop);
                    }
                    catch (Exception ex) { _log.LogWarning(ex, "Could not send a security alert"); }
                }
            }
            catch (OperationCanceledException) { }
        }

        private async Task ApplyHoldsAsync(CancellationToken stop)
        {
            // Let the app finish starting (migrations, seeding) first.
            try { await Task.Delay(TimeSpan.FromSeconds(30), stop); } catch (OperationCanceledException) { return; }
            while (!stop.IsCancellationRequested)
            {
                using (var scope = _scopes.CreateScope())
                {
                    try { await ContactChanges.ApplyDueAsync(scope.ServiceProvider); }
                    catch (Exception ex) { _log.LogError(ex, "Applying contact changes failed"); }
                    try { await PasswordChanges.ApplyDueAsync(scope.ServiceProvider); }
                    catch (Exception ex) { _log.LogError(ex, "Applying password changes failed"); }
                }
                try { await Task.Delay(Tick, stop); } catch (OperationCanceledException) { return; }
            }
        }
    }
}
