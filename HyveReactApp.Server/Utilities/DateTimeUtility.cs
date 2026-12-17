using HyveReactApp.Helpers;
using HyveReactApp.Models;
using System.Text.Json;

namespace HyveReactApp.Utilities
{
    public static class DateTimeUtility
    {
        //public static DateTime ConvertUtcToLocal(DateTime utcDate)
        //{
        //    var tz = SiteSettingCache.GetTimeZone();
        //    if (tz == null)
        //        return utcDate;

        //    int offset = tz.NegativeTime
        //        ? -tz.OffsetSeconds
        //        : tz.OffsetSeconds;

        //    if (tz.DayLightSaving)
        //        offset += 3600;

        //    return utcDate.AddSeconds(offset);
        //}

        private static TimeZoneInfo GetTimeZoneSafe(string tzId)
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(tzId);
            }
            catch (TimeZoneNotFoundException)
            {
                // IANA → Windows mapping
                return tzId switch
                {
                    "Asia/Beirut" => TimeZoneInfo.FindSystemTimeZoneById("Middle East Standard Time"),
                    _ => throw new TimeZoneNotFoundException($"Time zone '{tzId}' not found.")
                };
            }
        }

        // The opposite: a date/time on the SITE's clock (Settings → time zone) → UTC.
        // Used by reports: "1 May 00:00 in Beirut" → the UTC moment to filter the database with.
        public static DateTime ConvertLocalToUtc(DateTime localDate)
        {
            var citiesJson = SiteSettingCache.GetTimeZone()?.Cities;
            var tzId = string.IsNullOrWhiteSpace(citiesJson) ? null : JsonSerializer.Deserialize<List<string>>(citiesJson)?.FirstOrDefault();
            if (string.IsNullOrWhiteSpace(tzId)) return DateTime.SpecifyKind(localDate, DateTimeKind.Utc);
            var zone = GetTimeZoneSafe(tzId);
            var unspecified = DateTime.SpecifyKind(localDate, DateTimeKind.Unspecified);
            if (zone.IsInvalidTime(unspecified)) unspecified = unspecified.AddHours(1);   // skipped hour at a DST change
            return TimeZoneInfo.ConvertTimeToUtc(unspecified, zone);
        }

        public static DateTime ConvertUtcToLocal(DateTime utcDate)
        {
            var citiesJson = SiteSettingCache.GetTimeZone()?.Cities; // ["Asia/Beirut"]

            if (string.IsNullOrWhiteSpace(citiesJson))
                return utcDate;

            var cities = JsonSerializer.Deserialize<List<string>>(citiesJson);
            var tzId = cities?.FirstOrDefault();

            if (string.IsNullOrWhiteSpace(tzId))
                return utcDate;

            var timeZone = GetTimeZoneSafe(tzId);

            return TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.SpecifyKind(utcDate, DateTimeKind.Utc),
                timeZone
            );
        }

        public static string ConvertUtcToLocalFormatted(DateTime utcDate, string format)
        {
            var local = ConvertUtcToLocal(utcDate);
            return local.ToString(format, System.Globalization.CultureInfo.InvariantCulture);
        }

        // ---- shorthands, same convention as the ObjectOutputs: site time zone, as text ----
        // The standard date-time format every API output uses ("2026-11-13 09:45 AM").
        public const string LocalFormat = "yyyy-MM-dd hh:mm tt";

        // UTC → site-time text, null stays null.
        public static string Local(DateTime? utc) => utc is DateTime d ? ConvertUtcToLocalFormatted(d, LocalFormat) : null;
        // UTC → site-time date only ("2026-11-13").
        public static string LocalDate(DateTime? utc) => utc is DateTime d ? ConvertUtcToLocalFormatted(d, "yyyy-MM-dd") : null;
        // Today in the site time zone (for day buckets and "today" filters).
        public static DateTime SiteToday() => ConvertUtcToLocal(DateTime.UtcNow).Date;



        public static DateTime ConvertUtcToLocalByCountry(DateTime utcDate, Guid countryId, AppDbContext context)
        {
            var country = context.Countries.Where(c => c.Id == countryId).FirstOrDefault();

            if (country == null)
                return utcDate;

            var timezone = context.TimeZones.Where(c => c.Id == country.TimeZoneId).FirstOrDefault();

            if (timezone == null)
                return utcDate;

            var cities = JsonSerializer.Deserialize<List<string>>(timezone.Cities);
            var tzId = cities?.FirstOrDefault();

            if (string.IsNullOrWhiteSpace(tzId))
                return utcDate;

            var timeZone = GetTimeZoneSafe(tzId);
            return TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utcDate, DateTimeKind.Utc), timeZone);
        }

        public static string ConvertUtcToLocalByCountryFormatted(DateTime utcDate, Guid countryId, string format, AppDbContext context)
        {
            var local = ConvertUtcToLocalByCountry(utcDate, countryId, context);
            return local.ToString(format);
        }
    }
}
