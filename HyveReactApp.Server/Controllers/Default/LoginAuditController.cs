using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser")]
    public class LoginAuditController : ControllerBase
    {
        private readonly AppDbContext _context;

        public LoginAuditController(AppDbContext context)
        {
            _context = context;
        }

        static SemaphoreSlim GetPagedLock = new SemaphoreSlim(1, 1);

        [HttpPost("GetPaged")]
        public async Task<IActionResult> GetPaged([FromBody] PagingModel<LoginAudit> paging)
        {
            await GetPagedLock.WaitAsync();
            try
            {
                var query = _context.LoginAudits.AsQueryable();

                //// ---------------- FILTERS ----------------
                //if (!string.IsNullOrWhiteSpace(paging.TableName))
                //    query = query.Where(x => x.TableName == paging.TableName);

                //if (!string.IsNullOrWhiteSpace(paging.Action))
                //    query = query.Where(x => x.Action == paging.Action);

                //if (!string.IsNullOrWhiteSpace(paging.UserName))
                //    query = query.Where(x => x.UserName.Contains(paging.UserName));

                //if (paging.FromDate.HasValue)
                //    query = query.Where(x => x.CreatedAt >= paging.FromDate.Value);

                //if (paging.ToDate.HasValue)
                //    query = query.Where(x => x.CreatedAt <= paging.ToDate.Value);

                // ---------------- PAGING ----------------
                var totalCount = await query.CountAsync();

                var items = await query
                    .OrderByDescending(x => x.DateCreated)
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .Select(x => new
                    {
                        x.Id,
                        x.UserName,
                        x.Platform,
                        x.DeviceType,
                        Result = x.Result.GetDescription(),
                        x.IPAddress ,
                        DateCreated = DateTimeUtility.ConvertUtcToLocalFormatted(x.DateCreated, "yyyy-MM-dd hh:mm tt"),
                        x.OS,
                        x.Browser,
                        x.UserAgent,
                        x.FailureReason
                    })
                    .ToListAsync();

                return Ok(new
                {
                    paging.PageNumber,
                    paging.PageSize,
                    TotalCount = totalCount,
                    Items = items
                });
            }
            catch (Exception ex)
            {
                return BadRequest(HyveReactApp.Utilities.SafeError.Of(ex));
            }
            finally
            {
                GetPagedLock.Release();
            }
        }
    }
}
