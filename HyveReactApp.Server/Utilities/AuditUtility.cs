using HyveReactApp.Enums;
using HyveReactApp.Models;
using HyveReactApp.ViewModels;

namespace HyveReactApp.Utilities
{
    public interface ILoginAuditUtility
    {
        Task LogAsync(Guid? userId, string userName, LoginResult result, string failureReason, HttpContext httpContext, LoginContext context);
    }

    public class LoginAuditUtility : ILoginAuditUtility
    {
        private readonly AppDbContext _db;

        public LoginAuditUtility(AppDbContext db)
        {
            _db = db;
        }

        public async Task LogAsync(Guid? userId, string userName, LoginResult result, string failureReason, HttpContext httpContext, LoginContext context)
        {
            var audit = new LoginAudit();
            audit.Initialize();

            audit.UserId = userId;
            audit.UserName = userName;
            audit.Result = result;
            audit.FailureReason = failureReason;

            audit.Platform = context?.Platform;
            audit.DeviceType = context?.DeviceType;
            audit.OS = context?.OS;
            audit.Browser = context?.Browser;

            audit.UserAgent = httpContext.Request.Headers["User-Agent"].ToString();
            audit.IPAddress = httpContext.Connection.RemoteIpAddress?.ToString();

            _db.LoginAudits.Add(audit);
            await _db.SaveChangesAsync();
        }
    }
}
