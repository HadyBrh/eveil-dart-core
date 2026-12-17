using HyveReactApp.Modules;
using Microsoft.AspNetCore.Identity;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Models
{
    public class ApplicationUser : IdentityUserGuid
    {
        public ApplicationUser() : base()
        {
        }

        public ApplicationUser(string username) : base(username)
        {
        }

        public string FirstName { get; set; }
        public string LastName { get; set; }
        public string FullName { get; set; }
        public DateTime DateOfBirth { get; set; }
        public string CountryCode { get; set; }
        public string PhoneNumberCode { get; set; }
        public string PhoneNumberWithCode { get; set; }
        // Canonical E.164 form of the phone (e.g. "+9613964943"), used for reliable login lookups
        // regardless of how the number was formatted/spaced on entry.
        public string PhoneNumberE164 { get; set; }
        public bool IsDeleted { get; set; }
        public bool IsDisabled { get; set; }
        public DateTime DateCreated { get; set; }
        public DateTime DateUpdated { get; set; }

        [ForeignKey("CountryId")]
        public Guid CountryId { get; set; }
        public virtual Country Country { get; set; }
        public virtual ICollection<UserClaim> UserClaims { get; set; }
        public virtual ICollection<UserRole> UserRoles { get; set; }
        public virtual ICollection<UserLogin> UserLogins { get; set; }
        public virtual ICollection<UserToken> UserTokens { get; set; }
        public virtual ICollection<ItemAddress> UserAddresses { get; set; }
        public virtual ICollection<DeviceInfo> DeviceInfos { get; set; }
        public virtual ICollection<Notification> Notifications { get; set; }
        public virtual ICollection<UserNotification> UserNotifications { get; set; }
        public virtual ICollection<UserTopic> UserTopics { get; set; }

        [NotMapped]
        public virtual List<string> Roles { get; set; }

        [NotMapped]
        public string CreatedDate { get; set; }

        // Site-time text while the account is locked after failed sign-ins (users list), else null.
        [NotMapped]
        public string LockedUntil { get; set; }
    }

    public class IdentityUserGuid : IdentityUser<Guid>
    {
        public IdentityUserGuid() : base()
        {
            Id = Guid.NewGuid();
            SecurityStamp = Guid.NewGuid().ToString();
        }

        public IdentityUserGuid(string username) : this()
        {
            UserName = username;
        }
    }

    public class UserRole : IdentityUserRole<Guid>
    {
        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; }

        [ForeignKey("RoleId")]
        public virtual Role Role { get; set; }
    }

    public class Role : IdentityRole<Guid>
    {
        public Role()
        {
            Id = Guid.NewGuid();
        }

        public Role(string roleName) : this()
        {
            Name = roleName;
        }

        public virtual ICollection<UserRole> UserRoles { get; set; }
        public virtual ICollection<RoleClaim> RoleClaims { get; set; }
    }

    public class RoleClaim : IdentityRoleClaim<Guid>
    {
        public virtual Role Role { get; set; }
    }

    public class UserClaim : IdentityUserClaim<Guid>
    {
        public virtual ApplicationUser User { get; set; }
    }

    public class UserLogin : IdentityUserLogin<Guid>
    {
        public virtual ApplicationUser User { get; set; }
    }

    public class UserToken : IdentityUserToken<Guid>
    {
        public virtual ApplicationUser User { get; set; }
    }
}
