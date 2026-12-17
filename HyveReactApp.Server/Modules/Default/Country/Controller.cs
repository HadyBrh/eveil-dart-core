using HyveReactApp.Controllers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NodaTime;

namespace HyveReactApp.Modules
{
    [Route("api/[controller]")]
    [ApiController]
    public class CountryController : AbstractController<Country>
    {
        public CountryController(IServiceProvider provider) : base(provider)
        {
        }

        [HttpPost("Add")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Add([FromBody] Country model) => await base.Add(model);

        [HttpPost("Update")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> Update([FromBody] Country model) => await base.Update(model);

        [HttpPost("GetPaged")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetPaged([FromBody] PagingModel<Country> paging) => await base.GetPaged(paging);

        [HttpGet("GetFormData")]
        [Authorize(Roles = "SuperUser,Admin")]
        public override async Task<IActionResult> GetFormData()
        {
            await GetFormDataLock.WaitAsync();
            try
            {
                var Regions = (await _repository.FindManyAsync<Region>(u => !u.IsDeleted && !u.IsDisabled)).Select(u => new
                {
                    u.Id,
                    u.Name,
                });

                var Currencies = (await _repository.FindManyAsync<Currency>(u => !u.IsDeleted && !u.IsDisabled)).Select(u => new
                {
                    u.Id,
                    u.Name,
                });

                var Timezones = (await _repository.FindManyAsync<Modules.TimeZone>(u => !u.IsDeleted && !u.IsDisabled)).Select(u => new
                {
                    u.Id,
                    u.Name,
                });

                var data = await BuildEntity(nameof(Country));

                return Ok(new
                {
                    Regions,
                    Currencies,
                    Timezones,
                    data,
                });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetFormDataLock.Release();
            }
        }

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Delete")]
        public override async Task<IActionResult> Delete([FromBody] Country model) => await base.Delete(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("Restore")]
        public override async Task<IActionResult> Restore([FromBody] Country model) => await base.Restore(model);

        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("EnableDisable")]
        public override async Task<IActionResult> EnableDisable([FromBody] Country model) => await base.EnableDisable(model);

        static SemaphoreSlim UpdateTimeZonesLock = new SemaphoreSlim(1, 1);
        [Authorize(Roles = "SuperUser,Admin")]
        [HttpPost("UpdateTimeZones")]
        public async Task<IActionResult> UpdateTimeZones()
        {
            await UpdateTimeZonesLock.WaitAsync();
            try
            {
                var tzdb = DateTimeZoneProviders.Tzdb;
                var existingTimeZones = await _appDbContext.TimeZones.ToListAsync();
                var existingCountries = await _appDbContext.Countries.ToListAsync();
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

                    var matchingTimeZones = existingTimeZones
                        .Where(t => !string.IsNullOrEmpty(t.Cities) && t.Cities.Contains(tzId))
                        .ToList();

                    foreach (var timeZone in matchingTimeZones)
                    {
                        timeZone.OffsetSeconds = offsetSeconds;
                        timeZone.OffsetTime = offsetTime.ToString(@"hh\:mm\:ss");
                        timeZone.Abbreviation = abbreviation;
                        timeZone.DayLightSaving = isDst;
                        timeZone.NegativeTime = isNegative;
                        timeZone.DateUpdated = DateTime.UtcNow;

                        var matchingCountries = existingCountries
                            .Where(c => c.TimeZoneId == timeZone.Id)
                            .ToList();

                        foreach (var country in matchingCountries)
                        {
                            var yearStart = Instant.FromUtc(now.InUtc().Year, 1, 1, 0, 0);
                            var yearEnd = Instant.FromUtc(now.InUtc().Year, 12, 31, 23, 59);
                            var yearIntervals = zone.GetZoneIntervals(yearStart, yearEnd).ToList();

                            var dstIntervals = yearIntervals.Where(i => i.Savings != Offset.Zero).ToList();

                            country.HasDts = dstIntervals.Any();
                            country.DtsActive = isDst;

                            if (dstIntervals.Any())
                            {
                                var start = dstIntervals.Min(i => i.Start).ToDateTimeUtc();
                                var end = dstIntervals.Max(i => i.End).ToDateTimeUtc();

                                country.DtsStart = start;
                                country.DtsEnd = end;
                            }
                            else
                            {
                                country.DtsStart = null;
                                country.DtsEnd = null;
                            }

                            country.DateUpdated = DateTime.UtcNow;
                        }
                    }
                }

                await _appDbContext.SaveChangesAsync();

                return Ok("Timezones and countries updated successfully.");
            }
            catch (Exception ex)
            {
                return BadRequest(ex.InnerException?.Message ?? ex.Message);
            }
            finally
            {
                UpdateTimeZonesLock.Release();
            }
        }

        protected static SemaphoreSlim EnableAllLock = new(1, 1);
        [Authorize(Roles = "SuperUser")]
        [HttpPost("EnableAll")]
        public async Task<IActionResult> EnableAll()
        {
            await EnableAllLock.WaitAsync();
            try
            {
                var items = await _repository.GetAllAsync<Country>();
                foreach (var item in items)
                {
                    item.IsDisabled = false;
                    item.DateUpdated = DateTime.UtcNow;
                }
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                EnableAllLock.Release();
            }
        }

        protected static SemaphoreSlim DisableAllLock = new(1, 1);
        [Authorize(Roles = "SuperUser")]
        [HttpPost("DisableAll")]
        public async Task<IActionResult> DisableAll()
        {
            await DisableAllLock.WaitAsync();
            try
            {
                var items = await _repository.GetAllAsync<Country>();
                foreach (var item in items)
                {
                    item.IsDisabled = true;
                    item.DateUpdated = DateTime.UtcNow;
                }
                await _repository.SaveChangesAsync();
                return Ok();
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                DisableAllLock.Release();
            }
        }
    }
}
