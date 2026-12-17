using HyveReactApp.Models;
using Microsoft.Extensions.Options;
using System.Text;
using System.Text.Json;

namespace HyveReactApp.Utilities
{
    public interface IEmailUtility
    {
        Task SendAsync(string to, string subject, string html);

        // One message to several recipients, with optional file attachments.
        Task SendAsync(IEnumerable<string> to, string subject, string html, IEnumerable<EmailAttachment> attachments = null);
    }

    public record EmailAttachment(string Name, byte[] Content);

    public class BrevoEmailUtility : IEmailUtility
    {
        private readonly EmailSettings _settings;
        private readonly HttpClient _http;

        public BrevoEmailUtility(
            IOptions<EmailSettings> settings,
            HttpClient http)
        {
            _settings = settings.Value;
            _http = http;
        }

        public Task SendAsync(string to, string subject, string html) =>
            SendAsync(new[] { to }, subject, html);

        public async Task SendAsync(IEnumerable<string> to, string subject, string html, IEnumerable<EmailAttachment> attachments = null)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
            request.Headers.Add("api-key", _settings.ApiKey);

            var sender = new { name = _settings.Username, email = _settings.Email };
            var recipients = to.Select(e => new { email = e }).ToArray();
            var files = attachments?.Select(a => new { name = a.Name, content = Convert.ToBase64String(a.Content) }).ToArray();
            object body = files is { Length: > 0 }
                ? new { sender, to = recipients, subject, htmlContent = html, attachment = files }
                : new { sender, to = recipients, subject, htmlContent = html };

            request.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");

            var response = await _http.SendAsync(request);
            var responseBody = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new Exception($"Brevo error: {response.StatusCode} - {responseBody}");
            }
        }
    }
}
