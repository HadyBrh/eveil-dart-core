using HyveReactApp.Models;
using HyveReactApp.Utilities;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperUser")]
    public class AuditLogController : ControllerBase
    {
        private readonly AppDbContext _context;

        public AuditLogController(AppDbContext context)
        {
            _context = context;
        }

        static SemaphoreSlim GetPagedLock = new SemaphoreSlim(1, 1);

        [HttpPost("GetPaged")]
        public async Task<IActionResult> GetPaged([FromBody] AuditLogPagingModel paging)
        {
            await GetPagedLock.WaitAsync();
            try
            {
                var query = _context.AuditLogs.AsQueryable();

                // ---------------- FILTERS ----------------
                if (!string.IsNullOrWhiteSpace(paging.TableName))
                    query = query.Where(x => x.TableName == paging.TableName);

                if (!string.IsNullOrWhiteSpace(paging.Action))
                    query = query.Where(x => x.Action == paging.Action);

                if (!string.IsNullOrWhiteSpace(paging.UserName))
                    query = query.Where(x => x.UserName.Contains(paging.UserName));

                if (paging.FromDate.HasValue)
                    query = query.Where(x => x.CreatedAt >= paging.FromDate.Value);

                if (paging.ToDate.HasValue)
                    query = query.Where(x => x.CreatedAt <= paging.ToDate.Value);

                // ---------------- PAGING ----------------
                var totalCount = await query.CountAsync();

                var items = await query
                    .OrderByDescending(x => x.CreatedAt)
                    .Skip((paging.PageNumber - 1) * paging.PageSize)
                    .Take(paging.PageSize)
                    .Select(x => new
                    {
                        x.Id,
                        x.TableName,
                        x.EntityId,
                        x.Action,
                        x.UserName,
                        x.IpAddress,
                        CreatedAt = DateTimeUtility.ConvertUtcToLocalFormatted(x.CreatedAt, "yyyy-MM-dd hh:mm tt"),
                        x.ChangedColumns,
                        x.OldValues,
                        x.NewValues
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
