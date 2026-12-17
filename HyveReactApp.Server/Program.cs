using HyveReactApp.Helpers;
using HyveReactApp.Models;
using HyveReactApp.Repositories;
using HyveReactApp.Utilities;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.WriteIndented = true;
    });
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
// Full type names as schema ids: two classes with the same short name (e.g. IdModel) never break the docs.
// (Docs only.) The base controller gives every module an Add AND an Update on the plain POST
// address, which the app never calls (it uses /Add, /Update — and the base address is refused);
// the docs list the first one instead of failing.
builder.Services.AddSwaggerGen(o =>
{
    o.CustomSchemaIds(t => (t.FullName ?? t.Name).Replace("+", "."));
    o.ResolveConflictingActions(list => list.First());
});

builder.Services.Configure<FormOptions>(options =>
{
    options.ValueLengthLimit = int.MaxValue;
    options.MultipartBodyLengthLimit = int.MaxValue;
    options.MultipartHeadersLengthLimit = int.MaxValue;
});

builder.Services.Configure<KestrelServerOptions>(options =>
{
    options.Limits.MaxRequestBodySize = int.MaxValue;
});

builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton<AuditSaveChangesInterceptor>();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddDbContextPool<AppDbContext>((sp, options) =>
{
    options.UseLazyLoadingProxies().UseSqlServer(connectionString);
    options.AddInterceptors(sp.GetRequiredService<AuditSaveChangesInterceptor>());
});

builder.Services.AddDbContextFactory<AppDbContext>();

builder.Services.AddScoped<IApiRepository, ApiRepository>();
builder.Services.AddScoped<IVerificationUtility, VerificationUtility>();
builder.Services.AddScoped<ILoginProtection, LoginProtection>();
builder.Services.AddScoped<ILoginAuditUtility, LoginAuditUtility>();

builder.Services.Configure<EmailSettings>(builder.Configuration.GetSection("EmailSettings"));
builder.Services.AddHttpClient<BrevoEmailUtility>();
builder.Services.AddScoped<IEmailUtility, BrevoEmailUtility>();
builder.Services.AddHostedService<DashboardReportService>();
// Sends security alerts and applies contact / password changes after their hold period.
builder.Services.AddHostedService<AccountMaintenanceService>();
builder.Services.AddHostedService<HyveReactApp.Modules.OrderEmailService>();   // shop order e-mails
builder.Services.AddHostedService<HyveReactApp.Modules.UploadCleanupService>(); // deletes unused product photos daily
builder.Services.Configure<HyveReactApp.Modules.ShopOptions>(builder.Configuration.GetSection("Shop"));
// Removes old sign-in sessions / used refresh tokens.
builder.Services.AddHostedService<SessionCleanupService>();

// CORS: allowed browser origins come from config ("Cors:Origins": ["https://shop.com"]);
// default = the local dev client. Never "any origin" together with credentials.
var corsOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() is { Length: > 0 } o ? o : new[] { "https://localhost:5173" };
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(corsOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// Rate limits per IP for sign-in / sign-up / code endpoints (on top of the per-account rules in
// Settings → Failed sign-in protection). Generous enough that real users never hit them.
builder.Services.AddRateLimiter(options =>
{
    static string Ip(HttpContext c) => c.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    options.AddPolicy(SecurityDefaults.AuthPolicy, c => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(Ip(c),
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy(SecurityDefaults.SignupPolicy, c => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(Ip(c),
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromHours(1), QueueLimit = 0 }));
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (ctx, ct) =>
    {
        var retry = ctx.Lease.TryGetMetadata(System.Threading.RateLimiting.MetadataName.RetryAfter, out var ra) ? (int)Math.Ceiling(ra.TotalSeconds) : 60;
        ctx.HttpContext.Response.ContentType = "application/json";
        await ctx.HttpContext.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(new
        {
            message = "Too many attempts from your network. Please wait a moment and try again.",
            code = "RATE_LIMITED",
            retryAfterSeconds = retry,
        }), ct);
    };
});

// Behind a reverse proxy (Cloudflare / nginx / IIS ARR): trust X-Forwarded-For ONLY from the
// proxies listed in "Security:KnownProxies" — otherwise anyone could fake their IP.
var knownProxies = builder.Configuration.GetSection("Security:KnownProxies").Get<string[]>() ?? Array.Empty<string>();
builder.Services.Configure<Microsoft.AspNetCore.Builder.ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor | Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    foreach (var p in knownProxies)
        if (System.Net.IPAddress.TryParse(p, out var ip)) options.KnownProxies.Add(ip);
});

// Add Identity with cookie authentication
builder.Services.AddIdentity<ApplicationUser, Role>()
    .AddUserStore<UserStore<ApplicationUser, Role, AppDbContext, Guid, UserClaim, UserRole, UserLogin, UserToken, RoleClaim>>()
    .AddRoleStore<RoleStore<Role, AppDbContext, Guid, UserRole, RoleClaim>>()
    .AddEntityFrameworkStores<AppDbContext>();

// Configure cookie options (existing)
builder.Services.ConfigureApplicationCookie(options =>
{
    options.AccessDeniedPath = "/Account/AccessDenied";
    // The cookie lives as long as the session may stay idle (Auth:Web:IdleMinutes) and renews while
    // used; the session row (Helpers/Sessions.cs) is the real authority: idle + hard limit + revoke.
    // Rebuilt when appsettings.json changes (see change-token below).
    options.ExpireTimeSpan = TimeSpan.FromMinutes(AuthSettings.WebIdleMinutes(builder.Configuration));
    options.SlidingExpiration = true;
    // Every request: is this cookie's session still alive? (then Identity's security-stamp check)
    options.Events.OnValidatePrincipal = async ctx =>
    {
        await HyveReactApp.Helpers.Sessions.ValidateCookieAsync(ctx);
        if (ctx.Principal != null)
            await Microsoft.AspNetCore.Identity.SecurityStampValidator.ValidatePrincipalAsync(ctx);
    };
    // API calls get a real 401 { code, message } (the app goes to the login page and says why)
    // instead of a redirect to an HTML login page that the browser code can't use.
    options.Events.OnRedirectToLogin = ctx =>
    {
        if (ctx.Request.Path.StartsWithSegments("/api")) return HyveReactApp.Helpers.Sessions.WriteUnauthorizedAsync(ctx.HttpContext);
        ctx.Response.Redirect(ctx.RedirectUri);
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = ctx =>
    {
        if (ctx.Request.Path.StartsWithSegments("/api")) { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; }
        ctx.Response.Redirect(ctx.RedirectUri);
        return Task.CompletedTask;
    };
    options.Cookie.HttpOnly = true;                      // not readable by JavaScript
    options.Cookie.SameSite = SameSiteMode.Lax;          // not sent on cross-site posts (CSRF)
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest; // HTTPS-only when the site is on HTTPS
});

// Identity's security-stamp check (a second safety net; sessions already end at once). When it
// rebuilds the cookie it must keep the session id claim.
builder.Services.Configure<Microsoft.AspNetCore.Identity.SecurityStampValidatorOptions>(o =>
{
    o.ValidationInterval = TimeSpan.FromMinutes(5);
    o.OnRefreshingPrincipal = c =>
    {
        var sid = c.CurrentPrincipal?.FindFirst(HyveReactApp.Helpers.Sessions.SidClaim);
        if (sid != null && c.NewPrincipal?.Identity is System.Security.Claims.ClaimsIdentity id && !id.HasClaim(x => x.Type == sid.Type))
            id.AddClaim(new System.Security.Claims.Claim(sid.Type, sid.Value));
        return Task.CompletedTask;
    };
});

// 🔐 Add JWT Bearer authentication as an additional scheme
builder.Services.AddAuthentication()  // Do NOT set a default scheme here – Identity already provides cookie defaults
    .AddJwtBearer(options =>
    {
        // Tokens are checked fully: our signature, not expired (Auth:Mobile:AccessMinutes), our issuer /
        // audience when configured — and then their session (signed out / disabled → refused at once).
        var jwtIssuer = builder.Configuration["Jwt:Issuer"];
        var jwtAudience = builder.Configuration["Jwt:Audience"];
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = !string.IsNullOrWhiteSpace(jwtIssuer),
            ValidateAudience = !string.IsNullOrWhiteSpace(jwtAudience),
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            RequireSignedTokens = true,
            RequireExpirationTime = true,
            // grace for clock differences (Auth:ClockSkewSeconds, default 30 s)
            ClockSkew = TimeSpan.FromSeconds(AuthSettings.ClockSkewSeconds(builder.Configuration)),
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
        };
        options.Events = new Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerEvents
        {
            OnTokenValidated = HyveReactApp.Helpers.Sessions.ValidateTokenAsync,
            // 401 with { code, message } so the app knows: refresh, or sign in again (and why)
            OnChallenge = async ctx =>
            {
                if (!ctx.Request.Path.StartsWithSegments("/api")) return;
                ctx.HandleResponse();
                if (!ctx.HttpContext.Items.ContainsKey(HyveReactApp.Helpers.Sessions.FailKey) && ctx.AuthenticateFailure is Microsoft.IdentityModel.Tokens.SecurityTokenExpiredException)
                    ctx.HttpContext.Items[HyveReactApp.Helpers.Sessions.FailKey] = "TOKEN_EXPIRED";
                await HyveReactApp.Helpers.Sessions.WriteUnauthorizedAsync(ctx.HttpContext);
            },
        };
    });

// Edit appsettings.json → the cookie / token options above are rebuilt (no restart needed).
builder.Services.AddSingleton<Microsoft.Extensions.Options.IOptionsChangeTokenSource<Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationOptions>>(
    new Microsoft.Extensions.Options.ConfigurationChangeTokenSource<Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationOptions>(
        Microsoft.AspNetCore.Identity.IdentityConstants.ApplicationScheme, builder.Configuration));
builder.Services.AddSingleton<Microsoft.Extensions.Options.IOptionsChangeTokenSource<Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerOptions>>(
    new Microsoft.Extensions.Options.ConfigurationChangeTokenSource<Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerOptions>(
        Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerDefaults.AuthenticationScheme, builder.Configuration));

var app = builder.Build();
// Links in e-mails / messages fall back to appsettings "AppUrl" when Settings → Website address is empty.
HyveReactApp.Helpers.AppLinks.FallbackAppUrl = builder.Configuration["AppUrl"];
HyveReactApp.Helpers.SecurityAlerts.DefaultLanguage = builder.Configuration["DefaultLanguage"] ?? "en";
HyveReactApp.Modules.OrderEmails.WhatsappNumber = builder.Configuration["Shop:WhatsappNumber"];
// Error details are shown to the browser only in Development (see SafeError).
SafeError.ShowDetails = app.Environment.IsDevelopment();

// === AUTO-MIGRATION WITH FILE LOGGING ===
var logFilePath = Path.Combine(AppContext.BaseDirectory, "migration-log.txt");

using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var context = services.GetRequiredService<AppDbContext>();
        context.Database.Migrate();

        WriteMigrationLog($"Migration completed successfully.");
    }
    catch (Exception ex)
    {
        WriteMigrationLog($"Migration failed: {ex.Message}");
    }
}

// The log is only a convenience: if the file can't be written (antivirus scanning it,
// read-only folder…), carry on instead of stopping the whole website.
void WriteMigrationLog(string message)
{
    try { File.AppendAllText(logFilePath, $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {message}{Environment.NewLine}"); }
    catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
    {
        Console.WriteLine($"[migration-log] {message} (log file not writable: {ex.Message})");
    }
}

using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var dbContext = services.GetRequiredService<AppDbContext>();

    await DataSeeder.SeedCurrenciesAsync(dbContext);
    await DataSeeder.SeedRegionsAsync(dbContext);
    await DataSeeder.SeedTimeZonesAsync(dbContext);
    await DataSeeder.SeedCountriesAsync(dbContext);
    await DataSeeder.SeedStatesAsync(dbContext);
    await DataSeeder.SeedCitiesAsync(dbContext);
    await DataSeeder.SeedAreasAsync(dbContext);
    await DataSeeder.SeedLanguagesAsync(dbContext);
    await DataSeeder.SeedRolesAndSuperUserAsync(services);
    await DataSeeder.SeedSettings(services);
    // Use DbContextFactory
    var factory = services.GetRequiredService<IDbContextFactory<AppDbContext>>();
    SiteSettingCache.DbFactory = factory;
}

// Real client IP behind a known proxy (only when Security:KnownProxies is set).
app.UseForwardedHeaders();

// Security headers on every response.
app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";                 // no MIME guessing (uploads can't run as HTML)
    h["X-Frame-Options"] = "SAMEORIGIN";                     // no clickjacking from other sites
    h["Referrer-Policy"] = "strict-origin-when-cross-origin";
    h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    await next();
});

// HTTPS: enable on the live server with "Security:ForceHttps": true (once the site has a
// certificate) — redirects http → https and sends HSTS. Off by default so nothing breaks.
if (builder.Configuration.GetValue<bool>("Security:ForceHttps") && !app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseFileServer();
app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseAuthentication();  // This enables both cookie and JWT authentication
app.UseMiddleware<SoftDeleteUserMiddleware>();
app.UseAuthorization();
app.UseRateLimiter();

// Learn the public address of the app for message links — ONLY from signed-in staff, so nobody
// can point e-mail links to a fake site with a forged Origin header. (Settings → Website
// address / AppUrl, when set, always win.)
app.Use(async (ctx, next) =>
{
    if (ctx.Request.Path.StartsWithSegments("/api")
        && (ctx.User?.IsInRole("SuperUser") == true || ctx.User?.IsInRole("Admin") == true))
        HyveReactApp.Helpers.AppLinks.Detect(ctx.Request);
    await next();
});

app.MapControllers();
app.MapFallbackToFile("/index.html");

app.Run();