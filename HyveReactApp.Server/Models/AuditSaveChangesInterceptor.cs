using HyveReactApp.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using System.Security.Claims;
using System.Text.Json;

namespace HyveReactApp.Models
{
    public class AuditSaveChangesInterceptor : SaveChangesInterceptor
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public AuditSaveChangesInterceptor(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        public override InterceptionResult<int> SavingChanges(
            DbContextEventData eventData,
            InterceptionResult<int> result)
        {
            LogChanges(eventData.Context);
            return result;
        }

        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            LogChanges(eventData.Context);
            return new ValueTask<InterceptionResult<int>>(result);
        }

        private void LogChanges(DbContext context)
        {
            if (context == null) return;

            // Auditing is toggled dynamically via the site Setting. When disabled,
            // skip logging entirely.
            if (SiteSettingCache.GetSetting()?.EnableAuditLog != true) return;

            var httpContext = _httpContextAccessor.HttpContext;

            var userId = httpContext?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var userName = httpContext?.User?.Identity?.Name;
            var ip = httpContext?.Connection?.RemoteIpAddress?.ToString();
            var userAgent = httpContext?.Request.Headers["User-Agent"].ToString();

            var auditLogs = new List<AuditLog>();

            foreach (var entry in context.ChangeTracker.Entries()
                         .Where(e =>
                             e.State == EntityState.Added ||
                             e.State == EntityState.Modified ||
                             e.State == EntityState.Deleted))
            {
                if (entry.Entity is AuditLog || entry.Entity is UserSession || entry.Entity is UserSessionToken || entry.Entity is PasswordChangeRequest) continue;

                var audit = new AuditLog
                {
                    Id = Guid.NewGuid(),
                    TableName = entry.Metadata.GetTableName(),
                    Action = entry.State.ToString(),
                    EntityId = entry.Properties.First(p => p.Metadata.IsPrimaryKey()).CurrentValue is Guid guidValue ? guidValue : (Guid?)null,
                    UserId = userId,
                    UserName = userName,
                    IpAddress = ip,
                    UserAgent = userAgent,
                    CreatedAt = DateTime.UtcNow
                };

                var oldValues = new Dictionary<string, object>();
                var newValues = new Dictionary<string, object>();
                var changedColumns = new List<string>();

                foreach (var prop in entry.Properties)
                {
                    if (prop.Metadata.IsPrimaryKey()) continue;

                    if (entry.State == EntityState.Added)
                    {
                        newValues[prop.Metadata.Name] = prop.CurrentValue;
                    }
                    else if (entry.State == EntityState.Deleted)
                    {
                        oldValues[prop.Metadata.Name] = prop.OriginalValue;
                    }
                    else if (entry.State == EntityState.Modified && prop.IsModified)
                    {
                        changedColumns.Add(prop.Metadata.Name);
                        oldValues[prop.Metadata.Name] = prop.OriginalValue;
                        newValues[prop.Metadata.Name] = prop.CurrentValue;
                    }
                }

                audit.OldValues = oldValues.Any() ? JsonSerializer.Serialize(oldValues) : null;
                audit.NewValues = newValues.Any() ? JsonSerializer.Serialize(newValues) : null;
                audit.ChangedColumns = changedColumns.Any()
                    ? JsonSerializer.Serialize(changedColumns)
                    : null;

                auditLogs.Add(audit);
            }

            if (auditLogs.Any())
            {
                context.Set<AuditLog>().AddRange(auditLogs);
            }
        }
    }
}
