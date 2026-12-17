using HyveReactApp.Enums;
using HyveReactApp.Models;
using HyveReactApp.Modules;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace HyveReactApp.Helpers
{
    public static class DataSeeder
    {
        public static async Task SeedRolesAndSuperUserAsync(IServiceProvider services)
        {
            var dbContext = services.GetRequiredService<AppDbContext>();
            await dbContext.Database.MigrateAsync();

            var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
            var roleManager = services.GetRequiredService<RoleManager<Role>>();
            var config = services.GetRequiredService<IConfiguration>();

            string superuserFirstName = config["SuperuserFirstName"];
            string superuserLastName = config["SuperuserLastName"];
            string superUserEmail = config["SuperuserEmail"];
            string superuserCountryId = config["SuperuserCountryId"];
            string superuserCountryCode = config["SuperuserCountryCode"];
            string superuserPhoneNumberCode = config["SuperuserPhoneNumberCode"];
            string superuserPhoneNumber = config["SuperuserPhoneNumber"];
            string superUserPassword = config["SuperuserPassword"];

            var roleName = ApplicationRole.SuperUser.ToString();

            if (!await roleManager.RoleExistsAsync(roleName))
            {
                var superUserRole = new Role
                {
                    Id = RoleIds.SuperUser,
                    Name = roleName,
                    NormalizedName = roleName.ToUpper()
                };

                await roleManager.CreateAsync(superUserRole);
            }

            if (string.IsNullOrWhiteSpace(superUserEmail)) return;

            // The existing super user: by the configured email, otherwise the account that already has the
            // SuperUser role (e.g. the email was changed in the config) — that account is updated, never duplicated.
            var superUser = await userManager.FindByEmailAsync(superUserEmail)
                ?? (await userManager.GetUsersInRoleAsync(roleName)).OrderBy(u => u.IsDeleted).ThenBy(u => u.DateCreated).FirstOrDefault();
            var phoneWithCode = $"{superuserPhoneNumberCode} {superuserPhoneNumber}".Trim();
            var phoneDigits = new string(phoneWithCode.Where(char.IsDigit).ToArray());
            var phoneE164 = phoneDigits.Length >= 6 ? "+" + phoneDigits : null;

            if (superUser == null)
            {
                superUser = new ApplicationUser
                {
                    Id = Guid.NewGuid(),
                    UserName = superUserEmail,
                    Email = superUserEmail,
                    DateCreated = DateTime.UtcNow,
                };
                ApplySuperUserProfile(superUser);

                var createResult = await userManager.CreateAsync(superUser, superUserPassword);
                if (!createResult.Succeeded)
                {
                    throw new InvalidOperationException("Could not create the super user: " + string.Join("; ", createResult.Errors.Select(e => e.Description)));
                }
            }
            else
            {
                // The super user already exists → bring it in line with the configuration.
                ApplySuperUserProfile(superUser);
                superUser.UserName = superUserEmail;
                superUser.Email = superUserEmail;
                superUser.IsDeleted = false;
                superUser.IsDisabled = false;
                superUser.LockoutEnd = null;
                superUser.AccessFailedCount = 0;
                superUser.DateUpdated = DateTime.UtcNow;

                var updateResult = await userManager.UpdateAsync(superUser);
                if (!updateResult.Succeeded)
                {
                    throw new InvalidOperationException("Could not update the super user: " + string.Join("; ", updateResult.Errors.Select(e => e.Description)));
                }

                // Password: NOT overwritten on every start (the configured value may be known to
                // others — e.g. it sat in a committed file). Reset it on purpose only, by starting
                // the app once with the environment variable SUPERUSER_RESET_PASSWORD=true.
                var resetRequested = string.Equals(Environment.GetEnvironmentVariable("SUPERUSER_RESET_PASSWORD"), "true", StringComparison.OrdinalIgnoreCase);
                if (resetRequested && !string.IsNullOrEmpty(superUserPassword) && !await userManager.CheckPasswordAsync(superUser, superUserPassword))
                {
                    // Check the password rules first, so a rejected password never leaves the account without one.
                    foreach (var validator in userManager.PasswordValidators)
                    {
                        var check = await validator.ValidateAsync(userManager, superUser, superUserPassword);
                        if (!check.Succeeded)
                        {
                            throw new InvalidOperationException("The configured super user password is not valid: " + string.Join("; ", check.Errors.Select(e => e.Description)));
                        }
                    }

                    // (No reset-token providers are registered, so remove + add instead of a reset token.)
                    var removeResult = await userManager.RemovePasswordAsync(superUser);
                    var resetResult = removeResult.Succeeded ? await userManager.AddPasswordAsync(superUser, superUserPassword) : removeResult;
                    if (!resetResult.Succeeded)
                    {
                        throw new InvalidOperationException("Could not update the super user password: " + string.Join("; ", resetResult.Errors.Select(e => e.Description)));
                    }
                    try { await Sessions.RevokeUserAsync(dbContext, superUser.Id, SessionRules.ReasonPasswordReset); } catch { /* first run: no table yet */ }
                }
            }

            // Not userManager.IsInRoleAsync: it looks the row up by key as (UserId, RoleId), but this model's
            // key is (RoleId, UserId), so it always answers "no" and AddToRole then inserts a duplicate.
            var superUserId = superUser.Id;
            var hasRole = await dbContext.UserRoles.AnyAsync(ur => ur.UserId == superUserId && ur.Role.NormalizedName == roleName.ToUpper());
            if (!hasRole)
            {
                await userManager.AddToRoleAsync(superUser, roleName);
            }

            void ApplySuperUserProfile(ApplicationUser u)
            {
                u.FirstName = superuserFirstName;
                u.LastName = superuserLastName;
                u.FullName = $"{superuserFirstName} {superuserLastName}".Trim();
                u.EmailConfirmed = true;
                if (Guid.TryParse(superuserCountryId, out var countryId)) u.CountryId = countryId;
                u.CountryCode = superuserCountryCode;
                u.PhoneNumberCode = superuserPhoneNumberCode;
                u.PhoneNumber = superuserPhoneNumber;
                u.PhoneNumberWithCode = phoneWithCode;
                u.PhoneNumberE164 = phoneE164;
                u.PhoneNumberConfirmed = true;
            }
        }

        public static async Task SeedCurrenciesAsync(AppDbContext dbContext)
        {
            if (await dbContext.Currencies.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "Currencies.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var currencies = JsonSerializer.Deserialize<List<Currency>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (currencies != null && currencies.Count > 0)
            {
                dbContext.Currencies.AddRange(currencies);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedRegionsAsync(AppDbContext dbContext)
        {
            if (await dbContext.Regions.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "Regions.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var regions = JsonSerializer.Deserialize<List<Region>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (regions != null && regions.Count > 0)
            {
                dbContext.Regions.AddRange(regions);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedTimeZonesAsync(AppDbContext dbContext)
        {
            if (await dbContext.TimeZones.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "TimeZones.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var timeZones = JsonSerializer.Deserialize<List<Modules.TimeZone>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (timeZones != null && timeZones.Count > 0)
            {
                dbContext.TimeZones.AddRange(timeZones);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedCountriesAsync(AppDbContext dbContext)
        {
            if (await dbContext.Countries.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "Countries.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var countries = JsonSerializer.Deserialize<List<Country>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (countries != null && countries.Count > 0)
            {
                dbContext.Countries.AddRange(countries);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedStatesAsync(AppDbContext dbContext)
        {
            if (await dbContext.States.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "States.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var states = JsonSerializer.Deserialize<List<State>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (states != null && states.Count > 0)
            {
                dbContext.States.AddRange(states);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedCitiesAsync(AppDbContext dbContext)
        {
            if (await dbContext.Cities.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "Cities.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var cities = JsonSerializer.Deserialize<List<City>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (cities != null && cities.Count > 0)
            {
                dbContext.Cities.AddRange(cities);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedAreasAsync(AppDbContext dbContext)
        {
            if (await dbContext.Areas.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "Areas.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var areas = JsonSerializer.Deserialize<List<Area>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (areas != null && areas.Count > 0)
            {
                dbContext.Areas.AddRange(areas);
                await dbContext.SaveChangesAsync();
            }
        }
        
        public static async Task SeedLanguagesAsync(AppDbContext dbContext)
        {
            if (await dbContext.Languages.AnyAsync())
                return;

            var jsonPath = Path.Combine(AppContext.BaseDirectory, "Constants", "iso639_languages.json");
            if (!File.Exists(jsonPath))
                return;

            var json = await File.ReadAllTextAsync(jsonPath);
            var languages = JsonSerializer.Deserialize<List<Language>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (languages != null && languages.Count > 0)
            {
                dbContext.Languages.AddRange(languages);
                await dbContext.SaveChangesAsync();
            }
        }

        public static async Task SeedSettings(IServiceProvider services)
        {
            var dbContext = services.GetRequiredService<AppDbContext>();
            await dbContext.Database.MigrateAsync();

            var config = services.GetRequiredService<IConfiguration>();

            string settingName = config["SettingName"];
            string settingEmail = config["SettingEmail"];
            string settingCurrencyId = config["SettingCurrencyId"];
            string settingTimeZoneId = config["SettingTimeZoneId"];
            string settingCountryCode = config["SettingCountryCode"];
            string settingPhoneNumberCode = config["SettingPhoneNumberCode"];
            string settingPhoneNumber = config["SettingPhoneNumber"];

            var setting = await dbContext.Settings.FirstOrDefaultAsync();

            if (setting == null)
            {
                setting = new Setting
                {
                    Id = Guid.NewGuid(),
                    Name = settingName,
                    Email = settingEmail,
                    CountryCode = settingCountryCode,
                    PhoneNumberCode = settingPhoneNumberCode,
                    PhoneNumber = settingPhoneNumber,
                    PhoneNumberWithCode = $"{settingPhoneNumberCode} {settingPhoneNumber}",
                    CurrencyId = new Guid(settingCurrencyId),
                    TimeZoneId = new Guid(settingTimeZoneId),
                };

                await dbContext.AddAsync(setting);
                await dbContext.SaveChangesAsync();
            }
        }

    }
}
