using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using HyveReactApp.Enums;
using HyveReactApp.Modules;

namespace HyveReactApp.Models
{
    public class AppDbContext : IdentityDbContext<ApplicationUser, Role, Guid, UserClaim, UserRole, UserLogin, RoleClaim, UserToken>
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Store: order numbers are counted by the database, starting at 1001 (looks nicer than #1).
            modelBuilder.Entity<Order>().Property(o => o.OrderNumber).UseIdentityColumn(1001, 1);

            // sign-in sessions (Helpers/Sessions.cs)
            modelBuilder.Entity<UserSession>().HasIndex(x => new { x.UserId, x.RevokedUtc });
            modelBuilder.Entity<UserSessionToken>().HasIndex(x => x.TokenHash).IsUnique();
            modelBuilder.Entity<UserSessionToken>().HasIndex(x => x.SessionId);
            modelBuilder.Entity<PasswordChangeRequest>().HasIndex(x => new { x.UserId, x.Status });
            modelBuilder.Entity<PasswordChangeRequest>().HasIndex(x => x.CancelTokenHash);

            modelBuilder.Entity<Role>().HasKey(r => r.Id);
            modelBuilder.Entity<UserClaim>().HasKey(r => new { r.Id, r.UserId });
            modelBuilder.Entity<UserClaim>().Property(r => r.Id).ValueGeneratedOnAdd();
            modelBuilder.Entity<UserRole>().HasKey(r => new { r.RoleId, r.UserId });
            modelBuilder.Entity<UserLogin>().HasKey(r => r.UserId);
            modelBuilder.Entity<UserToken>().HasKey(r => r.UserId);
            modelBuilder.Entity<RoleClaim>().HasKey(r => new { r.Id, r.RoleId });
            modelBuilder.Entity<RoleClaim>().Property(r => r.Id).ValueGeneratedOnAdd();

            modelBuilder.Entity<Role>().HasMany<UserRole>(r => r.UserRoles).WithOne(r => r.Role).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.RoleId);
            modelBuilder.Entity<Role>().HasMany<RoleClaim>(r => r.RoleClaims).WithOne(r => r.Role).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.RoleId);
            modelBuilder.Entity<UserRole>().HasOne<Role>(r => r.Role).WithMany(r => r.UserRoles).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.RoleId);
            modelBuilder.Entity<UserRole>().HasOne<ApplicationUser>(r => r.User).WithMany(r => r.UserRoles).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<ApplicationUser>().HasMany<UserRole>(r => r.UserRoles).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<ApplicationUser>().HasMany<UserToken>(r => r.UserTokens).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<ApplicationUser>().HasMany<UserLogin>(r => r.UserLogins).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<ApplicationUser>().HasMany<UserClaim>(r => r.UserClaims).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<ApplicationUser>().HasMany<DeviceInfo>(r => r.DeviceInfos).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<ApplicationUser>().HasMany<Notification>(r => r.Notifications).WithOne(r => r.CreatedByUser).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.CreatedByUserId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<ApplicationUser>().HasMany<UserNotification>(r => r.UserNotifications).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<ApplicationUser>().HasMany<UserTopic>(r => r.UserTopics).WithOne(r => r.User).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<UserToken>().HasOne<ApplicationUser>(r => r.User).WithMany(r => r.UserTokens).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<UserLogin>().HasOne<ApplicationUser>(r => r.User).WithMany(r => r.UserLogins).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<UserClaim>().HasOne<ApplicationUser>(r => r.User).WithMany(r => r.UserClaims).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<UserRole>().HasOne<ApplicationUser>(r => r.User).WithMany(r => r.UserRoles).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.UserId);
            modelBuilder.Entity<ApplicationUser>().HasMany(r => r.UserClaims);
            modelBuilder.Entity<ApplicationUser>().HasMany(r => r.UserLogins);
            modelBuilder.Entity<ApplicationUser>().HasMany(r => r.UserTokens);
            modelBuilder.Entity<ApplicationUser>().HasMany(r => r.UserRoles);

            modelBuilder.Entity<Notification>().HasMany<UserNotification>().WithOne(un => un.Notification).HasForeignKey(un => un.NotificationId).OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Country>().HasMany(e => e.States).WithOne(a => a.Country).HasForeignKey(e => e.CountryId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<Country>().HasMany(e => e.Cities).WithOne(a => a.Country).HasForeignKey(e => e.CountryId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<Country>().HasMany(e => e.Areas).WithOne(a => a.Country).HasForeignKey(e => e.CountryId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<Country>().HasMany(e => e.ItemAddresses).WithOne(a => a.Country).HasForeignKey(e => e.CountryId).OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<State>().HasMany(e => e.Cities).WithOne(a => a.State).HasForeignKey(e => e.StateId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<State>().HasMany(e => e.Areas).WithOne(a => a.State).HasForeignKey(e => e.StateId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<State>().HasMany(e => e.ItemAddresses).WithOne(a => a.State).HasForeignKey(e => e.StateId).OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<City>().HasMany(e => e.Areas).WithOne(a => a.City).HasForeignKey(e => e.CityId).OnDelete(DeleteBehavior.NoAction);
            modelBuilder.Entity<City>().HasMany(e => e.ItemAddresses).WithOne(a => a.City).HasForeignKey(e => e.CityId).OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<Area>().HasMany(e => e.ItemAddresses).WithOne(a => a.Area).HasForeignKey(e => e.AreaId).OnDelete(DeleteBehavior.NoAction);
            
            modelBuilder.Entity<EntityDefinition>().HasMany(e => e.EntityPropertyDefinitions).WithOne(a => a.EntityDefinition).HasForeignKey(e => e.EntityDefinitionId).OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<Slider>().HasMany<SliderItem>(r => r.Items).WithOne(r => r.Slider).HasPrincipalKey(r => r.Id).HasForeignKey(r => r.SliderId).OnDelete(DeleteBehavior.NoAction);

            //########################################################################################
            //########################################################################################
            //########################################################################################
            //########################################################################################
            //##########################                               ###############################
            //##########################           CUSTOM              ###############################
            //##########################                               ###############################
            //########################################################################################
            //########################################################################################
            //########################################################################################
            //########################################################################################

            modelBuilder.Entity<CountrySetting>().HasOne(cs => cs.Country).WithMany(c => c.CountrySettings).HasForeignKey(cs => cs.CountryId).OnDelete(DeleteBehavior.Restrict);
            
            modelBuilder.Entity<CountryLanguage>().HasOne(cl => cl.CountrySetting).WithMany(cs => cs.CountryLanguages).HasForeignKey(cl => cl.CountrySettingId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<CountryLanguage>().HasOne(cl => cl.Language).WithMany().HasForeignKey(cl => cl.LanguageId).OnDelete(DeleteBehavior.Restrict);

            var normalizer = new UpperInvariantLookupNormalizer();

            var roles = new Dictionary<ApplicationRole, Guid>
            {
                { ApplicationRole.SuperUser, RoleIds.SuperUser },
                { ApplicationRole.Admin, RoleIds.Admin },
                { ApplicationRole.Customer, RoleIds.Customer },
                { ApplicationRole.Employee, RoleIds.Employee }
            };

            foreach (var (roleEnum, roleId) in roles)
            {
                var roleName = roleEnum.ToString();
                modelBuilder.Entity<Role>().HasData(
                    new Role
                    {
                        Id = roleId,
                        Name = roleName,
                        NormalizedName = normalizer.NormalizeName(roleName),
                        // Fixed (null, as in the existing migrations). Identity 10 gives a NEW random value
                        // each time otherwise → EF sees "pending model changes" and Database.Migrate()
                        // refuses to run (startup migrations would silently stop).
                        ConcurrencyStamp = null
                    }
                );
            }
            //modelBuilder.Entity<RoleClaim>().HasData(new RoleClaim() { Id = 1, RoleId = role.Id, ClaimType = "CanEdit", ClaimValue = "CanEdit" });
        }

        public DbSet<ApplicationUser> ApplicationUsers { get; set; }
        public new DbSet<Role> Roles { get; set; }
        public new DbSet<UserClaim> UserClaims { get; set; }
        public new DbSet<UserRole> UserRoles { get; set; }
        public new DbSet<UserLogin> UserLogins { get; set; }
        public new DbSet<UserToken> UserTokens { get; set; }
        public new DbSet<RoleClaim> RoleClaims { get; set; }
        public DbSet<Currency> Currencies { get; set; }
        public DbSet<Region> Regions { get; set; }
        public DbSet<Modules.TimeZone> TimeZones { get; set; }
        public DbSet<Country> Countries { get; set; }
        public DbSet<State> States { get; set; }
        public DbSet<City> Cities { get; set; }
        public DbSet<Area> Areas { get; set; }
        public DbSet<ItemAddress> ItemAddresses { get; set; }
        public DbSet<Setting> Settings { get; set; }
        public DbSet<Language> Languages { get; set; }
        public DbSet<CountrySetting> CountrySettings { get; set; }
        public DbSet<CountryLanguage> CountryLanguages { get; set; }
        public DbSet<EntityDefinition> EntityDefinitions { get; set; }
        public DbSet<EntityPropertyDefinition> EntityPropertyDefinitions { get; set; }
        public DbSet<EntityValue> EntityValues { get; set; }
        public DbSet<AuditLog> AuditLogs { get; set; }
        public DbSet<LoginAudit> LoginAudits { get; set; }
        public DbSet<DashboardReport> DashboardReports { get; set; }
        public DbSet<ContactChangeRequest> ContactChangeRequests { get; set; }
        public DbSet<UserSession> UserSessions { get; set; }
        public DbSet<UserSessionToken> UserSessionTokens { get; set; }
        public DbSet<PasswordChangeRequest> PasswordChangeRequests { get; set; }
        public DbSet<VerificationCode> VerificationCodes { get; set; }
        public DbSet<DeviceInfo> DeviceInfos { get; set; }
        public DbSet<Notification> Notifications { get; set; }
        public DbSet<UserNotification> UserNotifications { get; set; }
        public DbSet<UserTopic> UserTopics { get; set; }
        public DbSet<Slider> Sliders { get; set; }
        public DbSet<SliderItem> SliderItems { get; set; }
        public DbSet<SliderActionDefinition> SliderActionDefinitions { get; set; }

        // ---- Eveil D'art store ----
        public DbSet<Category> Categories { get; set; }
        public DbSet<Color> Colors { get; set; }
        public DbSet<PromoCode> PromoCodes { get; set; }
        public DbSet<Product> Products { get; set; }
        public DbSet<ProductImage> ProductImages { get; set; }
        public DbSet<ProductVariant> ProductVariants { get; set; }
        public DbSet<ProductColorOption> ProductColorOptions { get; set; }
        public DbSet<Order> Orders { get; set; }
        public DbSet<OrderItem> OrderItems { get; set; }
        public DbSet<SiteContent> SiteContents { get; set; }
        public DbSet<NewsletterSubscriber> NewsletterSubscribers { get; set; }
        public DbSet<ProductReview> ProductReviews { get; set; }
        public DbSet<InstagramPost> InstagramPosts { get; set; }
    }
}
