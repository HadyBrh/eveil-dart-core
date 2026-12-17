using System.Net;
using System.Net.Sockets;

namespace HyveReactApp.Utilities
{
    // SSRF protection for the features that make the SERVER fetch a URL a user typed
    // (e.g. importing from a link, an image proxy, webhooks).
    public static class UrlSafety
    {
        public static bool IsHttp(Uri u) => u != null && (u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeHttp);

        // localhost, private LAN ranges, link-local (cloud metadata 169.254.169.254), loopback,
        // single-label names (intranet) — the server must never be made to call these.
        public static bool IsPrivateHost(string host)
        {
            if (string.IsNullOrWhiteSpace(host)) return true;
            host = host.Trim().Trim('[', ']').TrimEnd('.').ToLowerInvariant();
            if (host == "localhost" || host.EndsWith(".localhost") || host.EndsWith(".local") || host.EndsWith(".internal")) return true;
            if (!IPAddress.TryParse(host, out var ip)) return !host.Contains('.');
            if (IPAddress.IsLoopback(ip)) return true;
            if (ip.AddressFamily == AddressFamily.InterNetworkV6)
            {
                if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
                else return ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6UniqueLocal || ip.Equals(IPAddress.IPv6Any);
            }
            var b = ip.GetAddressBytes();
            return b[0] == 10 || b[0] == 127 || b[0] == 0
                || (b[0] == 172 && b[1] >= 16 && b[1] <= 31)
                || (b[0] == 192 && b[1] == 168)
                || (b[0] == 169 && b[1] == 254)
                || (b[0] == 100 && b[1] >= 64 && b[1] <= 127);
        }

        // Follows redirects itself (max 5) and refuses any hop that leaves the allowed hosts or
        // points to a private address. Response.RequestMessage = the final request, as before.
        public class SafeRedirectHandler : DelegatingHandler
        {
            private readonly Func<string, bool> _allowedHost;
            public SafeRedirectHandler(HttpMessageHandler inner, Func<string, bool> allowedHost) : base(inner) { _allowedHost = allowedHost; }

            protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
            {
                var current = request;
                for (var hop = 0; ; hop++)
                {
                    if (!IsHttp(current.RequestUri) || IsPrivateHost(current.RequestUri.Host) || !_allowedHost(current.RequestUri.Host))
                        throw new HttpRequestException("Blocked address: " + current.RequestUri?.Host);
                    var response = await base.SendAsync(current, ct);
                    var code = (int)response.StatusCode;
                    if (code < 300 || code > 399 || response.Headers.Location == null) return response;
                    if (hop >= 5) return response;
                    var next = response.Headers.Location.IsAbsoluteUri ? response.Headers.Location : new Uri(current.RequestUri, response.Headers.Location);
                    response.Dispose();
                    var copy = new HttpRequestMessage(HttpMethod.Get, next);
                    foreach (var h in request.Headers) copy.Headers.TryAddWithoutValidation(h.Key, h.Value);
                    current = copy;
                }
            }
        }
    }
}
