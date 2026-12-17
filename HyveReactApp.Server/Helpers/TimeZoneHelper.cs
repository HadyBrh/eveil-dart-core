using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;
using NodaTime;

namespace HyveReactApp.Helpers
{
    public static class TimeZoneHelper
    {
        public static async Task ReupdateAllTimeZonesAsync(AppDbContext dbContext)
        {
            var tzdb = DateTimeZoneProviders.Tzdb;
            var existingTimeZones = await dbContext.TimeZones.ToListAsync();
            var now = SystemClock.Instance.GetCurrentInstant();

            foreach (var tzId in tzdb.Ids)
            {
                var zone = tzdb[tzId];
                var interval = zone.GetZoneInterval(now);

                var offsetSeconds = interval.StandardOffset.Seconds;
                var offsetTime = TimeSpan.FromSeconds(offsetSeconds);
                var abbreviation = interval.Name;
                var isDst = interval.Savings != Offset.Zero;
                var isNegative = offsetSeconds < 0;

                var existing = existingTimeZones.FirstOrDefault(t => t.Name == tzId);
                if (existing != null)
                {
                    existing.OffsetSeconds = offsetSeconds;
                    existing.OffsetTime = offsetTime.ToString(@"hh\:mm\:ss");
                    existing.Abbreviation = abbreviation;
                    existing.DayLightSaving = isDst;
                    existing.NegativeTime = isNegative;
                    existing.DateUpdated = DateTime.UtcNow;
                }
                else
                {
                    dbContext.TimeZones.Add(new HyveReactApp.Modules.TimeZone
                    {
                        Id = Guid.NewGuid(),
                        Name = tzId,
                        Description = tzId.Replace("_", " "),
                        OffsetSeconds = offsetSeconds,
                        OffsetTime = offsetTime.ToString(@"hh\:mm\:ss"),
                        Abbreviation = abbreviation,
                        DayLightSaving = isDst,
                        NegativeTime = isNegative,
                        IsDeleted = false,
                        IsDisabled = false,
                        DateCreated = DateTime.UtcNow,
                        DateUpdated = DateTime.UtcNow,
                        Index = 0
                    });
                }
            }

            await dbContext.SaveChangesAsync();
        }
    }
}
