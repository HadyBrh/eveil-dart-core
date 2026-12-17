using HyveReactApp.Models;
using HyveReactApp.Modules;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Helpers
{
    public static class SiteSettingCache
    {
        private static Setting _cachedSetting;
        private static DateTime _cacheTime;
        private static readonly object _lock = new object();

        public static IDbContextFactory<AppDbContext> DbFactory { get; set; }

        public static Setting GetSetting()
        {
            if (DbFactory == null)
                return null;

            lock (_lock)
            {
                if (_cachedSetting != null)
                    return _cachedSetting;
            }

            using (var db = DbFactory.CreateDbContext())
            {
                var setting = db.Settings
                    .Include(s => s.TimeZone)
                    .FirstOrDefault();

                lock (_lock)
                {
                    _cachedSetting = setting;
                    _cacheTime = DateTime.UtcNow;
                }

                return setting;
            }
        }

        public static void Clear()
        {
            lock (_lock)
            {
                _cachedSetting = null;
                _cacheTime = DateTime.MinValue;
            }
        }

        public static Modules.TimeZone GetTimeZone()
        {
            return GetSetting()?.TimeZone;
        }

        // The site's time zone as an IANA id (e.g. "Asia/Beirut") for NodaTime.
        // TimeZone.Name is a display label — "(UTC+02:00) Beirut" — which NodaTime does not know,
        // so using it silently fell back to UTC (quiet hours, reminder times, daily limits and
        // report schedules were all 2–3 hours off). The real id is in Cities (["Asia/Beirut"]).
        public static string GetTimeZoneId() => ResolveIana(GetTimeZone());

        public static string ResolveIana(Modules.TimeZone tz)
        {
            if (tz == null) return "UTC";
            var tzdb = NodaTime.DateTimeZoneProviders.Tzdb;
            try
            {
                if (!string.IsNullOrWhiteSpace(tz.Cities))
                {
                    var cities = System.Text.Json.JsonSerializer.Deserialize<List<string>>(tz.Cities) ?? new();
                    var hit = cities.FirstOrDefault(c => tzdb.GetZoneOrNull(c) != null);
                    if (hit != null) return hit;
                }
            }
            catch { /* not JSON */ }
            if (!string.IsNullOrWhiteSpace(tz.Name) && tzdb.GetZoneOrNull(tz.Name) != null) return tz.Name;
            // Description is the Windows id ("Middle East Standard Time") → map it to IANA.
            if (!string.IsNullOrWhiteSpace(tz.Description)
                && NodaTime.TimeZones.TzdbDateTimeZoneSource.Default.WindowsMapping.PrimaryMapping.TryGetValue(tz.Description, out var iana))
                return iana;
            return "UTC";
        }
    }
}
