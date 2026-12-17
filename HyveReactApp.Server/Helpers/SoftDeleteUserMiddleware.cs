using HyveReactApp.Models;
using Microsoft.AspNetCore.Identity;

namespace HyveReactApp.Helpers
{
    public class SoftDeleteUserMiddleware
    {
        private readonly RequestDelegate _next;

        public SoftDeleteUserMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task Invoke(HttpContext context, UserManager<ApplicationUser> userManager, SignInManager<ApplicationUser> signInManager)
        {
            if (context.User.Identity.IsAuthenticated)
            {
                var user = await userManager.GetUserAsync(context.User);

                if (user != null && (user.IsDeleted || user.IsDisabled))
                {
                    await signInManager.SignOutAsync();

                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    await context.Response.WriteAsJsonAsync(new { message = "Your account has been deactivated." });
                    return;
                }
            }

            await _next(context);
        }
    }
}
