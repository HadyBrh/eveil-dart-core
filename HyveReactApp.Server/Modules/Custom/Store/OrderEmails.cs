using System.Globalization;
using System.Net;
using System.Text;
using System.Threading.Channels;
using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;

namespace HyveReactApp.Modules
{
    /*
      The shop's order e-mails:
        • OrderReceived  → the customer, right after checkout
        • NewOrderAdmin  → the shop owner (Settings → E-mail), right after checkout
        • OrderShipped   → the customer, when the admin sets the status to Shipped

      They are put in a queue and sent in the background (OrderEmailService below), so placing an
      order never waits on — or fails because of — the e-mail service.
      Nothing is sent while EmailSettings:ApiKey isn't set (it's only written to the log).
    */
    public static class OrderEmails
    {
        public record Message(string To, string Subject, string Html);

        private static readonly Channel<Message> Queue = Channel.CreateBounded<Message>(
            new BoundedChannelOptions(2000) { FullMode = BoundedChannelFullMode.DropOldest });
        internal static ChannelReader<Message> Reader => Queue.Reader;

        // Read once at start-up (Program.cs).
        public static string WhatsappNumber { get; set; }

        private static void Enqueue(string to, string subject, string html)
        {
            if (string.IsNullOrWhiteSpace(to) || to.EndsWith("@example.com", StringComparison.OrdinalIgnoreCase)) return;
            Queue.Writer.TryWrite(new Message(to.Trim(), subject, html));
        }

        public static void OrderReceived(Order o)
        {
            var body = new StringBuilder()
                .Append(P("We've received your order. Every piece is handmade to order, so please allow <strong>1–2 weeks</strong> before it's ready for delivery. We'll message you once it's on the way."))
                .Append(P(o.PaymentStatus == HyveReactApp.Enums.PaymentStatus.Paid ? "Payment: <strong>received — thank you</strong>." : $"Payment: <strong>{PaymentText(o.PaymentMethod)}</strong>."))
                .Append(ItemsTable(o)).Append(Totals(o))
                .Append(Small($"Delivering to: {E(o.DeliveryAddress)}, {E(o.DeliveryArea)}"))
                .Append(Button(AppLinks.Link("account"), "View my orders"));
            Enqueue(o.CustomerEmail, $"Order #{o.OrderNumber} received — {ShopName}", Layout($"Thank you, {E(o.CustomerName)}!", body.ToString()));
        }

        private static string PaymentText(HyveReactApp.Enums.PaymentMethod m) => m switch
        {
            HyveReactApp.Enums.PaymentMethod.Whish => "Whish",
            HyveReactApp.Enums.PaymentMethod.Omt => "OMT",
            HyveReactApp.Enums.PaymentMethod.BankTransfer => "bank transfer",
            HyveReactApp.Enums.PaymentMethod.Card => "card",
            _ => "cash on delivery",
        };

        public static void NewOrderAdmin(Order o)
        {
            var admin = SiteSettingCache.GetSetting()?.Email;
            var body = new StringBuilder()
                .Append(P($"{E(o.CustomerPhone)}{(string.IsNullOrWhiteSpace(o.CustomerEmail) ? "" : " · " + E(o.CustomerEmail))}"))
                .Append(ItemsTable(o)).Append(Totals(o))
                .Append(Small($"Delivering to: {E(o.DeliveryAddress)}, {E(o.DeliveryArea)}"))
                .Append(string.IsNullOrWhiteSpace(o.DeliveryNotes) ? "" : Small($"Notes: {E(o.DeliveryNotes)}"))
                .Append(Button(AppLinks.Link("orders"), "Open orders"));
            Enqueue(admin, $"New order #{o.OrderNumber} — {Money(o.Total)}", Layout($"New order from {E(o.CustomerName)}", body.ToString()));
        }

        // To the admin: counted products that are running out (Product → Track stock)
        public static void LowStock(List<Stock.Low> items)
        {
            var admin = SiteSettingCache.GetSetting()?.Email;
            var list = new StringBuilder("<ul style=\"padding-left:18px;margin:12px 0\">");
            foreach (var i in items)
                list.Append($"<li style=\"margin:4px 0\">{E(i.Name)} — <strong>{(i.Left <= 0 ? "sold out" : $"{i.Left} left")}</strong></li>");
            list.Append("</ul>");
            var body = new StringBuilder()
                .Append(P("These pieces are running low after the latest order:"))
                .Append(list.ToString())
                .Append(Button(AppLinks.Link("catalog"), "Update stock"));
            var subject = items.Count == 1 ? $"Low stock: {items[0].Name}" : $"Low stock: {items.Count} pieces";
            Enqueue(admin, subject, Layout("Time to make more", body.ToString()));
        }

        // To the admin: a customer wrote a review — it waits, hidden, until approved.
        public static void NewReview(ProductReview r, string productName)
        {
            var admin = SiteSettingCache.GetSetting()?.Email;
            var stars = new string('★', r.Rating) + new string('☆', 5 - r.Rating);
            var body = new StringBuilder()
                .Append(P($"<strong>{E(r.Name)}</strong> reviewed <strong>{E(productName)}</strong>{(r.VerifiedBuyer ? " (verified buyer)" : "")}:"))
                .Append(P($"<span style=\"color:#5c3d2e;font-size:18px;\">{stars}</span><br>{E(r.Text)}"))
                .Append(Small(r.PhotoUrl == null ? "No photo." : "A photo is attached — see it on the dashboard."))
                .Append(Button(AppLinks.Link("reviews"), "Approve or hide"));
            Enqueue(admin, $"New review ({r.Rating}★) — {productName}", Layout("A new review is waiting", body.ToString()));
        }

        public static void OrderShipped(Order o)
        {
            var body = new StringBuilder()
                .Append(P($"Hi {E(o.CustomerName)}, great news — order <strong>#{o.OrderNumber}</strong> has been handed off for delivery to {E(o.DeliveryArea)}. It should reach you soon."))
                .Append(ItemsTable(o))
                .Append(P($"Amount to pay on delivery: <strong>{Money(o.Total)}</strong>"))
                .Append(Button(AppLinks.Link("account"), "View my orders"));
            Enqueue(o.CustomerEmail, $"Order #{o.OrderNumber} is on the way! — {ShopName}", Layout("Your order is on the way!", body.ToString()));
        }

        // ------------------------------------------------------------------ HTML pieces
        // Colours match the shop: cream #faf6f0, brown #5c3d2e, dark #2b211b, muted #cabca8.

        private static string ShopName => SiteSettingCache.GetSetting()?.Name ?? "Eveil d'Art";
        private static string E(string s) => WebUtility.HtmlEncode(s ?? "");
        private static string Money(decimal v) => "$" + v.ToString("0.00", CultureInfo.InvariantCulture);
        private static string P(string html) => $"<p style=\"margin:0 0 16px;color:#4a3d33;line-height:1.6;\">{html}</p>";
        private static string Small(string html) => $"<p style=\"margin:12px 0 0;font-size:13px;color:#6b5c4d;\">{html}</p>";

        private static string Button(string url, string label) => string.IsNullOrWhiteSpace(url) ? "" :
            $"<div style=\"margin-top:24px;\"><a href=\"{E(url)}\" style=\"display:inline-block;background:#5c3d2e;color:#faf6f0;text-decoration:none;font-family:Arial,sans-serif;font-size:14px;padding:12px 22px;border-radius:999px;\">{E(label)}</a></div>";

        private static string Layout(string titleHtml, string bodyHtml)
        {
            var wa = string.IsNullOrWhiteSpace(WhatsappNumber) ? "" :
                $"Questions? Message us on <a href=\"https://wa.me/{E(WhatsappNumber)}\" style=\"color:#5c3d2e;\">WhatsApp</a>.";
            return "<!doctype html><html><body style=\"margin:0;\">" +
                   "<div style=\"background:#faf6f0;padding:32px 16px;font-family:Georgia,'Times New Roman',serif;color:#2b211b;\">" +
                   "<div style=\"max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #cabca8;\">" +
                   $"<div style=\"background:#5c3d2e;padding:24px 32px;\"><h1 style=\"margin:0;color:#faf6f0;font-size:20px;letter-spacing:0.02em;\">{E(ShopName)}</h1></div>" +
                   $"<div style=\"padding:32px;\"><h2 style=\"margin:0 0 16px;font-size:18px;color:#2b211b;\">{titleHtml}</h2>{bodyHtml}</div>" +
                   (wa == "" ? "" : $"<div style=\"padding:20px 32px;border-top:1px solid #cabca8;font-size:13px;color:#6b5c4d;\">{wa}</div>") +
                   "</div></div></body></html>";
        }

        private static string ItemsTable(Order o)
        {
            var rows = new StringBuilder();
            foreach (var i in o.Items ?? Enumerable.Empty<OrderItem>())
            {
                var details = string.Join(" · ", new[] { i.VariantLabel, i.ColorLabel }.Where(s => !string.IsNullOrWhiteSpace(s)));
                rows.Append("<tr><td style=\"padding:8px 0;border-bottom:1px solid #f0e9df;\">")
                    .Append($"<div style=\"font-weight:bold;\">{E(i.ProductName)}</div>")
                    .Append(details == "" ? "" : $"<div style=\"font-size:13px;color:#6b5c4d;\">{E(details)}</div>")
                    .Append($"<div style=\"font-size:13px;color:#6b5c4d;\">Qty: {i.Quantity}</div></td>")
                    .Append($"<td style=\"padding:8px 0;border-bottom:1px solid #f0e9df;text-align:right;white-space:nowrap;vertical-align:top;\">{Money(i.LineTotal)}</td></tr>");
            }
            return $"<table style=\"width:100%;border-collapse:collapse;margin:16px 0;\">{rows}</table>";
        }

        private static string Totals(Order o)
        {
            string Row(string label, string value, bool bold = false) =>
                $"<tr><td style=\"padding:2px 0;{(bold ? "font-weight:bold;font-size:16px;padding-top:8px;border-top:1px solid #cabca8;" : "font-size:14px;color:#6b5c4d;")}\">{label}</td>" +
                $"<td style=\"padding:2px 0;text-align:right;{(bold ? "font-weight:bold;font-size:16px;padding-top:8px;border-top:1px solid #cabca8;" : "font-size:14px;color:#6b5c4d;")}\">{value}</td></tr>";

            var rows = new StringBuilder(Row("Subtotal", Money(o.Subtotal)));
            if (o.Discount > 0) rows.Append(Row($"Discount{(string.IsNullOrWhiteSpace(o.PromoCode) ? "" : $" ({E(o.PromoCode)})")}", "-" + Money(o.Discount)));
            rows.Append(Row("Delivery", o.DeliveryFee > 0 ? Money(o.DeliveryFee) : "Free"));
            rows.Append(Row("Total", Money(o.Total), bold: true));
            return $"<table style=\"width:100%;border-collapse:collapse;margin-top:8px;\">{rows}</table>";
        }
    }

    // Sends the queued order e-mails, one by one, in the background.
    public class OrderEmailService : BackgroundService
    {
        private readonly IServiceScopeFactory _scopes;
        private readonly IConfiguration _config;
        private readonly ILogger<OrderEmailService> _log;

        public OrderEmailService(IServiceScopeFactory scopes, IConfiguration config, ILogger<OrderEmailService> log)
        {
            _scopes = scopes;
            _config = config;
            _log = log;
        }

        protected override async Task ExecuteAsync(CancellationToken stop)
        {
            try
            {
                await foreach (var m in OrderEmails.Reader.ReadAllAsync(stop))
                {
                    var key = _config["EmailSettings:ApiKey"];
                    if (string.IsNullOrWhiteSpace(key) || key.StartsWith("YOUR_", StringComparison.OrdinalIgnoreCase))
                    {
                        _log.LogInformation("E-mail not set up (EmailSettings:ApiKey) — skipped \"{Subject}\" to {To}", m.Subject, m.To);
                        continue;
                    }
                    try
                    {
                        using var scope = _scopes.CreateScope();
                        await scope.ServiceProvider.GetRequiredService<IEmailUtility>().SendAsync(m.To, m.Subject, m.Html);
                        _log.LogInformation("Sent \"{Subject}\" to {To}", m.Subject, m.To);
                    }
                    catch (Exception ex) { _log.LogWarning(ex, "Could not send \"{Subject}\" to {To}", m.Subject, m.To); }
                }
            }
            catch (OperationCanceledException) { /* shutting down */ }
        }
    }
}
