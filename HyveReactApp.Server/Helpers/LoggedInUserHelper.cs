using HyveReactApp.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace HyveReactApp.Helpers
{
    public static class LoggedInUserHelper
    {
        public static async Task<ApplicationUser> GetLoggedInUserAsync(ClaimsPrincipal userPrincipal, UserManager<ApplicationUser> userManager, AppDbContext dbContext)
        {
            var user = await userManager.GetUserAsync(userPrincipal);
            if (user == null) return null;
            var fullUser = await dbContext.Users.Include(u => u.UserRoles).ThenInclude(ur => ur.Role).FirstOrDefaultAsync(u => u.Id == user.Id);
            return fullUser;
        }
    }

}
