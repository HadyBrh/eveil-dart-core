using System.Collections.Concurrent;
using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Helpers
{
    // Which countries' phone numbers the site accepts (Settings → General → Phone number countries,
    // ISO codes like "LB" or "LB,AE"). The phone fields only offer these countries; the server checks
    // every NEW / CHANGED number too, so the rule can't be skipped by calling the API directly.
    // Numbers already saved are never rejected (editing a user / address with an older number works).
    public static class PhonePolicy
    {
        public const string Default = "LB";

        /// <summary>"lb, ae" → ["LB","AE"] (valid ISO-2 only, no duplicates); empty → ["LB"].</summary>
        public static List<string> Parse(string raw)
        {
            var list = (raw ?? "").Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(x => x.Trim().ToUpperInvariant())
                .Where(x => x.Length == 2 && x.All(c => c >= 'A' && c <= 'Z'))
                .Distinct().ToList();
            return list.Count > 0 ? list : new List<string> { Default };
        }

        public static string Normalize(string raw) => string.Join(",", Parse(raw));

        /// <summary>The allowed countries from the current settings.</summary>
        public static List<string> Allowed() => Parse(SiteSettingCache.GetSetting()?.PhoneCountries);

        // ISO → dialling code digits ("LB" → "961"), from the Countries table (cached).
        private static readonly ConcurrentDictionary<string, string> Codes = new();

        private static async Task<List<string>> DiallingCodesAsync(AppDbContext db, List<string> iso)
        {
            var missing = iso.Where(i => !Codes.ContainsKey(i)).ToList();
            if (missing.Count > 0)
            {
                var rows = await db.Countries.AsNoTracking().Where(c => missing.Contains(c.Code)).Select(c => new { c.Code, c.CodePhone }).ToListAsync();
                foreach (var r in rows) Codes[r.Code.ToUpperInvariant()] = new string((r.CodePhone ?? "").Where(char.IsDigit).ToArray());
            }
            return iso.Select(i => Codes.TryGetValue(i, out var c) ? c : null).Where(c => !string.IsNullOrEmpty(c)).ToList();
        }

        /// <summary>Is this number from an allowed country? Empty numbers are left to the form's own "required" rule.</summary>
        public static async Task<bool> IsAllowedAsync(AppDbContext db, string phone, List<string> allowed = null)
        {
            var digits = new string((phone ?? "").Where(char.IsDigit).ToArray());
            if (digits.Length == 0) return true;
            var codes = await DiallingCodesAsync(db, allowed ?? Allowed());
            if (codes.Count == 0) return true; // codes unknown (no Countries data) → don't block anyone
            return codes.Any(c => digits.StartsWith(c));
        }

        /// <summary>Only checked when the number is new or changed (old saved numbers keep working).</summary>
        public static async Task<bool> IsAllowedChangeAsync(AppDbContext db, string newPhone, string oldPhone, List<string> allowed = null)
        {
            string D(string p) => new string((p ?? "").Where(char.IsDigit).ToArray());
            if (D(newPhone) == D(oldPhone)) return true;
            return await IsAllowedAsync(db, newPhone, allowed);
        }
    }
}
