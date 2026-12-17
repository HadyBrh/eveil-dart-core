using System.Collections.Concurrent;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using HyveReactApp.Models;
using HyveReactApp.Modules;
using HyveReactApp.Utilities;
using HyveReactApp.ViewModels;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace HyveReactApp.Helpers
{
    // Sign-in sessions (one row per device, Models/UserSession.cs; decisions in SessionRules.cs).
    //
    //  Website: an HttpOnly cookie that carries the session id ("hsid"). Every request checks the row
    //           (cached a few seconds; a revoke clears the cache at once), so sign-out, disable,
    //           delete, password change, … end the cookie immediately — not "within 5 minutes".
    //  Mobile:  a short access JWT (also with "hsid") + a refresh token that works once and rotates.
    //           A refresh token used twice = a stolen copy → the whole session is ended + alert.
    public static class Sessions
    {
        public const string SidClaim = "hsid";
        /// <summary>HttpContext.Items key: why authentication failed (sent to the app as the 401 code).</summary>
        public const string FailKey = "auth.fail";
        /// <summary>Requests with this header (background polls) don't count as activity.</summary>
        public const string PassiveHeader = "X-Background";

        // ------------------------------------------------------------------ create
        public sealed class Created
        {
            public UserSession Session;
            public string RefreshToken;      // mobile only — the plain token, returned once, never stored
            public int RefreshSeconds;
        }

        public static async Task<Created> CreateAsync(AppDbContext db, IConfiguration cfg, HttpContext http, ApplicationUser user,
            string kind, string method, bool rememberMe, LoginContext ctx, bool alert = true)
        {
            var now = DateTime.UtcNow;
            var ua = Trunc(http?.Request.Headers.UserAgent.ToString(), 512);
            var mobile = kind == SessionRules.KindMobile;
            var absolute = now.AddMinutes(mobile ? AuthSettings.MobileAbsoluteMinutes(cfg) : AuthSettings.WebAbsoluteMinutes(cfg));
            var idle = TimeSpan.FromMinutes(mobile ? AuthSettings.MobileRefreshIdleMinutes(cfg) : AuthSettings.WebIdleMinutes(cfg));
            var ip = Trunc(http?.Connection.RemoteIpAddress?.ToString(), 64);

            var s = new UserSession
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                Kind = kind,
                Method = Trunc(method, 20),
                RememberMe = rememberMe,
                DeviceName = Trunc(SessionRules.DeviceName(kind, ua, ctx?.OS, ctx?.DeviceType), 120),
                Browser = Trunc(mobile ? "App" : SessionRules.BrowserOf(ua), 60),
                OS = Trunc(mobile ? (ctx?.DeviceType ?? ctx?.OS) : SessionRules.OsOf(ua), 60),
                Platform = Trunc(ctx?.Platform, 30),
                UserAgent = ua,
                CreatedIp = ip,
                LastIp = ip,
                CreatedUtc = now,
                LastSeenUtc = now,
                IdleExpiresUtc = SessionRules.NextIdle(now, idle, absolute),
                AbsoluteExpiresUtc = absolute,
            };

            // "New sign-in" alert: only when this user had sessions before and never this device.
            var hadAny = await db.UserSessions.AnyAsync(x => x.UserId == user.Id);
            var knownDevice = hadAny && await db.UserSessions.AnyAsync(x => x.UserId == user.Id && x.DeviceName == s.DeviceName);

            db.UserSessions.Add(s);
            var created = new Created { Session = s };
            if (mobile)
            {
                var (token, row) = NewRefreshRow(cfg, s, now);
                db.UserSessionTokens.Add(row);
                created.RefreshToken = token;
                created.RefreshSeconds = (int)Math.Max(0, (row.ExpiresUtc - now).TotalSeconds);
            }
            await db.SaveChangesAsync();

            if (alert && hadAny && !knownDevice && AuthSettings.NewDeviceAlert(cfg))
                await SafeAsync(() => QueueAlertAsync(db, cfg, user, s, newDevice: true));
            return created;
        }

        private static (string token, UserSessionToken row) NewRefreshRow(IConfiguration cfg, UserSession s, DateTime now)
        {
            var token = SessionRules.NewToken();
            var row = new UserSessionToken
            {
                Id = Guid.NewGuid(),
                SessionId = s.Id,
                TokenHash = SessionRules.Hash(token),
                CreatedUtc = now,
                ExpiresUtc = SessionRules.NextIdle(now, TimeSpan.FromMinutes(AuthSettings.MobileRefreshIdleMinutes(cfg)), s.AbsoluteExpiresUtc),
            };
            return (token, row);
        }

        // ------------------------------------------------------------------ website cookie
        public static Task SignInCookieAsync(SignInManager<ApplicationUser> signIn, ApplicationUser user, UserSession s) =>
            signIn.SignInWithClaimsAsync(user,
                new AuthenticationProperties { IsPersistent = s.RememberMe, AllowRefresh = true },
                new[] { new Claim(SidClaim, s.Id.ToString()) });

        /// <summary>
        /// Re-issues THIS device's cookie (e.g. after a password change gave the user a new security
        /// stamp) keeping its session and "remember me". Use instead of SignInManager.RefreshSignInAsync,
        /// which would drop the session id.
        /// </summary>
        public static async Task RefreshCookieAsync(SignInManager<ApplicationUser> signIn, HttpContext http, ApplicationUser user)
        {
            var sid = SidOf(http.User);
            var auth = await http.AuthenticateAsync(IdentityConstants.ApplicationScheme);
            var props = auth?.Properties ?? new AuthenticationProperties { IsPersistent = true };
            var claims = sid is Guid g ? new[] { new Claim(SidClaim, g.ToString()) } : Array.Empty<Claim>();
            await signIn.SignInWithClaimsAsync(user, props, claims);
        }

        // ------------------------------------------------------------------ mobile access token
        public static (string token, int seconds) IssueAccessToken(IConfiguration cfg, ApplicationUser user, IEnumerable<string> roles, UserSession s, DateTime now)
        {
            var minutes = AuthSettings.MobileAccessMinutes(cfg);
            var claims = new List<Claim>
            {
                new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
                new(JwtRegisteredClaimNames.Email, user.Email ?? ""),
                new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new(JwtRegisteredClaimNames.Iat, new DateTimeOffset(now).ToUnixTimeSeconds().ToString(), ClaimValueTypes.Integer64),
                new(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new(ClaimTypes.Name, user.UserName ?? ""),
                new(SidClaim, s.Id.ToString()),
            };
            foreach (var r in roles ?? Array.Empty<string>()) claims.Add(new Claim(ClaimTypes.Role, r));

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]));
            var jwt = new JwtSecurityToken(
                issuer: cfg["Jwt:Issuer"], audience: cfg["Jwt:Audience"], claims: claims,
                notBefore: now, expires: now.AddMinutes(minutes),
                signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
            return (new JwtSecurityTokenHandler().WriteToken(jwt), minutes * 60);
        }

        // ------------------------------------------------------------------ per-request check
        private sealed class Entry
        {
            public Guid UserId;
            public SessionRules.State State;
            public string RevokedReason;
            public DateTime LastSeenUtc;
            public DateTime CachedUntil;
        }

        private static readonly ConcurrentDictionary<Guid, Entry> Cache = new();
        private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(10);

        private static async Task<Entry> LoadAsync(AppDbContext db, Guid sid, DateTime now)
        {
            var row = await db.UserSessions.AsNoTracking().Where(x => x.Id == sid)
                .Select(x => new
                {
                    x.UserId, x.Kind, x.IdleExpiresUtc, x.AbsoluteExpiresUtc, x.RevokedUtc, x.RevokedReason, x.AccessIssuedUtc, x.LastSeenUtc,
                    UserActive = db.Users.Any(u => u.Id == x.UserId && !u.IsDeleted && !u.IsDisabled),
                })
                .FirstOrDefaultAsync();
            var e = new Entry { CachedUntil = now.Add(CacheTtl), State = new SessionRules.State { Exists = row != null } };
            if (row != null)
            {
                e.UserId = row.UserId;
                e.RevokedReason = row.RevokedReason;
                e.LastSeenUtc = row.LastSeenUtc;
                e.State.Kind = row.Kind;
                e.State.IdleExpiresUtc = row.IdleExpiresUtc;
                e.State.AbsoluteExpiresUtc = row.AbsoluteExpiresUtc;
                e.State.RevokedUtc = row.RevokedUtc;
                e.State.AccessIssuedUtc = row.AccessIssuedUtc;
                e.State.UserActive = row.UserActive;
            }
            if (Cache.Count > 20000) foreach (var kv in Cache) if (kv.Value.CachedUntil <= now) Cache.TryRemove(kv.Key, out _);
            Cache[sid] = e;
            return e;
        }

        /// <summary>Checks a session for a request; when <paramref name="touch"/>, counts the request as activity.</summary>
        public static async Task<(SessionRules.Outcome outcome, string code)> CheckAsync(AppDbContext db, IConfiguration cfg, Guid sid, Guid userId,
            DateTime? tokenIssuedUtc, bool touch, string ip)
        {
            var now = DateTime.UtcNow;
            var e = Cache.TryGetValue(sid, out var c) && c.CachedUntil > now ? c : await LoadAsync(db, sid, now);
            if (e.State.Exists && e.UserId != userId) return (SessionRules.Outcome.NotFound, "SESSION_ENDED");

            var outcome = SessionRules.Evaluate(e.State, now, tokenIssuedUtc);
            if (outcome == SessionRules.Outcome.Valid && touch && SessionRules.ShouldTouch(e.LastSeenUtc, now))
            {
                var idle = TimeSpan.FromMinutes(e.State.Kind == SessionRules.KindMobile ? AuthSettings.MobileRefreshIdleMinutes(cfg) : AuthSettings.WebIdleMinutes(cfg));
                var nextIdle = SessionRules.NextIdle(now, idle, e.State.AbsoluteExpiresUtc);
                var lastIp = Trunc(ip, 64);
                await db.UserSessions.Where(x => x.Id == sid && x.RevokedUtc == null)
                    .ExecuteUpdateAsync(u => u.SetProperty(x => x.LastSeenUtc, now).SetProperty(x => x.IdleExpiresUtc, nextIdle).SetProperty(x => x.LastIp, lastIp));
                e.LastSeenUtc = now;
                e.State.IdleExpiresUtc = nextIdle;
            }
            return (outcome, outcome == SessionRules.Outcome.Valid ? null : SessionRules.CodeOf(outcome, e.RevokedReason));
        }

        public static void Evict(Guid sid) => Cache.TryRemove(sid, out _);

        private static void EvictUser(Guid userId)
        {
            foreach (var kv in Cache) if (kv.Value.UserId == userId) Cache.TryRemove(kv.Key, out _);
        }

        // ------------------------------------------------------------------ revoke
        public static async Task RevokeAsync(AppDbContext db, Guid sid, string reason)
        {
            var now = DateTime.UtcNow;
            try
            {
                await db.UserSessions.Where(x => x.Id == sid && x.RevokedUtc == null)
                    .ExecuteUpdateAsync(u => u.SetProperty(x => x.RevokedUtc, now).SetProperty(x => x.RevokedReason, reason));
            }
            finally { Evict(sid); }
        }

        /// <summary>Ends every session of the user, except <paramref name="exceptSid"/> (this device) when given.</summary>
        public static async Task RevokeUserAsync(AppDbContext db, Guid userId, string reason, Guid? exceptSid = null)
        {
            var now = DateTime.UtcNow;
            try
            {
                await db.UserSessions.Where(x => x.UserId == userId && x.RevokedUtc == null && (exceptSid == null || x.Id != exceptSid))
                    .ExecuteUpdateAsync(u => u.SetProperty(x => x.RevokedUtc, now).SetProperty(x => x.RevokedReason, reason));
            }
            finally { EvictUser(userId); }
        }

        // ------------------------------------------------------------------ refresh (mobile)
        public sealed class RefreshResult
        {
            public string Error;              // null = ok
            public string Code;
            public string AccessToken;
            public int AccessSeconds;
            public string RefreshToken;       // null when it was a duplicate request (keep the one you got)
            public int RefreshSeconds;
            public Guid SessionId;
        }

        public static async Task<RefreshResult> RefreshAsync(AppDbContext db, IConfiguration cfg, HttpContext http, UserManager<ApplicationUser> users, string presented)
        {
            var now = DateTime.UtcNow;
            if (string.IsNullOrWhiteSpace(presented)) return Fail("NO_REFRESH_TOKEN");
            var hash = SessionRules.Hash(presented);
            var tok = await db.UserSessionTokens.AsNoTracking().FirstOrDefaultAsync(t => t.TokenHash == hash);
            if (tok == null) return Fail("INVALID_REFRESH_TOKEN");

            Evict(tok.SessionId);
            var e = await LoadAsync(db, tok.SessionId, now);
            var sessionOutcome = SessionRules.Evaluate(e.State, now);
            var outcome = SessionRules.EvaluateRefresh(new SessionRules.TokenState
            {
                Exists = true, ExpiresUtc = tok.ExpiresUtc, UsedUtc = tok.UsedUtc, Session = sessionOutcome,
            }, now, TimeSpan.FromSeconds(AuthSettings.ReuseGraceSeconds(cfg)));

            switch (outcome)
            {
                case SessionRules.RefreshOutcome.SessionEnded:
                    return Fail(SessionRules.CodeOf(sessionOutcome, e.RevokedReason));
                case SessionRules.RefreshOutcome.Expired:
                    return Fail("SESSION_EXPIRED");
                case SessionRules.RefreshOutcome.ReuseDetected:
                    await RevokeAsync(db, tok.SessionId, SessionRules.ReasonTokenReuse);
                    var owner = await users.FindByIdAsync(e.UserId.ToString());
                    var stolen = await db.UserSessions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == tok.SessionId);
                    if (owner != null && stolen != null) await SafeAsync(() => QueueAlertAsync(db, cfg, owner, stolen, newDevice: false));
                    return Fail("SESSION_REVOKED");
            }

            var user = await users.FindByIdAsync(e.UserId.ToString());
            if (user == null || user.IsDeleted || user.IsDisabled)
            {
                await RevokeAsync(db, tok.SessionId, user == null || user.IsDeleted ? SessionRules.ReasonAccountDeleted : SessionRules.ReasonAccountDisabled);
                return Fail("ACCOUNT_INACTIVE");
            }
            var session = await db.UserSessions.FirstAsync(x => x.Id == tok.SessionId);
            var result = new RefreshResult { SessionId = session.Id };

            if (outcome == SessionRules.RefreshOutcome.Valid)
            {
                // Atomic: only one of two simultaneous refreshes can use the token.
                var claimed = await db.UserSessionTokens.Where(t => t.Id == tok.Id && t.UsedUtc == null)
                    .ExecuteUpdateAsync(u => u.SetProperty(t => t.UsedUtc, now));
                if (claimed == 1)
                {
                    var (token, row) = NewRefreshRow(cfg, session, now);
                    db.UserSessionTokens.Add(row);
                    result.RefreshToken = token;
                    result.RefreshSeconds = (int)Math.Max(0, (row.ExpiresUtc - now).TotalSeconds);
                }
                // claimed == 0 → the other request won: answer like a duplicate (access token only)
            }

            session.LastSeenUtc = now;
            session.LastIp = Trunc(http?.Connection.RemoteIpAddress?.ToString(), 64);
            session.IdleExpiresUtc = SessionRules.NextIdle(now, TimeSpan.FromMinutes(AuthSettings.MobileRefreshIdleMinutes(cfg)), session.AbsoluteExpiresUtc);
            session.AccessIssuedUtc = now;
            await db.SaveChangesAsync();
            Evict(session.Id);

            var roles = await users.GetRolesAsync(user);
            (result.AccessToken, result.AccessSeconds) = IssueAccessToken(cfg, user, roles, session, now);
            return result;

            static RefreshResult Fail(string code) => new() { Error = "invalid_grant", Code = code };
        }

        // ------------------------------------------------------------------ helpers
        public static Guid? SidOf(ClaimsPrincipal p) =>
            Guid.TryParse(p?.FindFirst(SidClaim)?.Value, out var g) ? g : null;

        public static Guid? UserIdOf(ClaimsPrincipal p) =>
            Guid.TryParse(p?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? p?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var g) ? g : null;

        public static bool IsPassive(HttpContext http) =>
            http.Request.Headers.ContainsKey(PassiveHeader)
            || (HttpMethods.IsGet(http.Request.Method) && http.Request.Path.StartsWithSegments("/api/Auth/Session", StringComparison.OrdinalIgnoreCase)
                && !http.Request.Path.StartsWithSegments("/api/Auth/Sessions", StringComparison.OrdinalIgnoreCase));

        private static string Trunc(string v, int n) => string.IsNullOrEmpty(v) ? v : (v.Length <= n ? v : v[..n]);

        private static async Task SafeAsync(Func<Task> f) { try { await f(); } catch { /* alerts never break a sign-in */ } }

        // ------------------------------------------------------------------ authentication events
        /// <summary>Cookie: runs on every request with a cookie (Program.cs, before the security-stamp check).</summary>
        public static async Task ValidateCookieAsync(CookieValidatePrincipalContext ctx)
        {
            var p = ctx.Principal;
            if (p?.Identity?.IsAuthenticated != true) return;
            var http = ctx.HttpContext;
            var db = http.RequestServices.GetRequiredService<AppDbContext>();
            var cfg = http.RequestServices.GetRequiredService<IConfiguration>();
            var userId = UserIdOf(p);
            if (userId == null) { await RejectAsync(ctx, "SESSION_ENDED"); return; }

            try
            {
                var sid = SidOf(p);
                if (sid == null)
                {
                    // A cookie from before sessions existed: give it a session (no one is signed out by the upgrade).
                    var adopted = await AdoptAsync(db, cfg, http, userId.Value);
                    if (adopted == null) { await RejectAsync(ctx, "ACCOUNT_INACTIVE"); return; }
                    if (p.Identity is ClaimsIdentity id) id.AddClaim(new Claim(SidClaim, adopted.Id.ToString()));
                    ctx.ReplacePrincipal(p);
                    ctx.ShouldRenew = true;
                    return;
                }
                var (outcome, code) = await CheckAsync(db, cfg, sid.Value, userId.Value, null, touch: !IsPassive(http), http.Connection.RemoteIpAddress?.ToString());
                if (outcome != SessionRules.Outcome.Valid) await RejectAsync(ctx, code);
            }
            catch (Exception ex)
            {
                // Database unreachable: don't sign everyone out over a blip (nothing else works either).
                http.RequestServices.GetService<ILoggerFactory>()?.CreateLogger("Sessions").LogWarning(ex, "Session check failed (allowed)");
            }
        }

        private static async Task RejectAsync(CookieValidatePrincipalContext ctx, string code)
        {
            ctx.HttpContext.Items[FailKey] = code;
            // On EVERY response (also anonymous ones like public settings): the app learns at once that
            // this device was signed out, and why — even before it calls a signed-in endpoint.
            if (!ctx.HttpContext.Response.HasStarted) ctx.HttpContext.Response.Headers["X-Auth-Reason"] = code;
            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
        }

        private static async Task<UserSession> AdoptAsync(AppDbContext db, IConfiguration cfg, HttpContext http, Guid userId)
        {
            var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null || user.IsDeleted || user.IsDisabled) return null;
            var ua = Trunc(http.Request.Headers.UserAgent.ToString(), 512);
            var recent = DateTime.UtcNow.AddMinutes(-5);
            // several requests of the same page arrive together → one session, not five
            var existing = await db.UserSessions.FirstOrDefaultAsync(x => x.UserId == userId && x.Method == "Existing" && x.RevokedUtc == null && x.UserAgent == ua && x.CreatedUtc >= recent);
            if (existing != null) return existing;
            return (await CreateAsync(db, cfg, http, user, SessionRules.KindWeb, "Existing", true, null, alert: false)).Session;
        }

        /// <summary>Bearer (mobile): runs after the JWT signature / expiry are valid.</summary>
        public static async Task ValidateTokenAsync(TokenValidatedContext ctx)
        {
            var http = ctx.HttpContext;
            var sid = SidOf(ctx.Principal);
            var userId = UserIdOf(ctx.Principal);
            if (sid == null || userId == null)
            {
                // Tokens from before sessions can't be signed out → refused; the app signs in again once.
                http.Items[FailKey] = "SESSION_UPGRADE";
                ctx.Fail("SESSION_UPGRADE");
                return;
            }
            var db = http.RequestServices.GetRequiredService<AppDbContext>();
            var cfg = http.RequestServices.GetRequiredService<IConfiguration>();
            try
            {
                var issued = ctx.SecurityToken?.ValidFrom is DateTime vf && vf > DateTime.MinValue ? DateTime.SpecifyKind(vf, DateTimeKind.Utc) : (DateTime?)null;
                var (outcome, code) = await CheckAsync(db, cfg, sid.Value, userId.Value, issued, touch: !IsPassive(http), http.Connection.RemoteIpAddress?.ToString());
                if (outcome != SessionRules.Outcome.Valid)
                {
                    http.Items[FailKey] = code;
                    if (!http.Response.HasStarted) http.Response.Headers["X-Auth-Reason"] = code;
                    ctx.Fail(code);
                }
            }
            catch (Exception ex)
            {
                http.RequestServices.GetService<ILoggerFactory>()?.CreateLogger("Sessions").LogWarning(ex, "Session check failed (allowed)");
            }
        }

        /// <summary>401 body for API calls: { code, message } so the app can say why.</summary>
        public static async Task WriteUnauthorizedAsync(HttpContext http)
        {
            // Endpoints that accept the cookie AND the bearer token challenge both: answer once.
            if (http.Response.HasStarted || http.Items.ContainsKey("auth.401.written")) return;
            http.Items["auth.401.written"] = true;
            var code = http.Items.TryGetValue(FailKey, out var c) && c is string s ? s : "UNAUTHENTICATED";
            http.Response.StatusCode = StatusCodes.Status401Unauthorized;
            http.Response.ContentType = "application/json";
            var lang = http.Request.Headers.AcceptLanguage.ToString().ToLowerInvariant();
            await http.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(new { code, message = LocalizationUtility.T(lang, "AUTH_" + code) }));
        }

        // ------------------------------------------------------------------ list / cleanup
        public static async Task<List<UserSession>> ActiveAsync(AppDbContext db, Guid userId)
        {
            var now = DateTime.UtcNow;
            return await db.UserSessions.AsNoTracking()
                .Where(x => x.UserId == userId && x.RevokedUtc == null && x.IdleExpiresUtc > now && x.AbsoluteExpiresUtc > now)
                .OrderByDescending(x => x.LastSeenUtc).Take(100).ToListAsync();
        }

        /// <summary>Removes old rows (ended over 90 days ago). Kept that long so "new device" alerts know the user's devices.</summary>
        public static async Task<int> CleanupAsync(AppDbContext db)
        {
            var cutoff = DateTime.UtcNow.AddDays(-90);
            var tokenCutoff = DateTime.UtcNow.AddDays(-2);
            var oldSessions = db.UserSessions.Where(x => (x.RevokedUtc != null && x.RevokedUtc < cutoff) || x.AbsoluteExpiresUtc < cutoff || x.IdleExpiresUtc < cutoff).Select(x => x.Id);
            var t = await db.UserSessionTokens.Where(x => oldSessions.Contains(x.SessionId) || (x.UsedUtc != null && x.UsedUtc < tokenCutoff) || x.ExpiresUtc < tokenCutoff).ExecuteDeleteAsync();
            var s = await db.UserSessions.Where(x => (x.RevokedUtc != null && x.RevokedUtc < cutoff) || x.AbsoluteExpiresUtc < cutoff || x.IdleExpiresUtc < cutoff).ExecuteDeleteAsync();
            return t + s;
        }

        // ------------------------------------------------------------------ "confirm it's you" (step-up)
        public static async Task<UserSession> CurrentAsync(AppDbContext db, ClaimsPrincipal user) =>
            SidOf(user) is Guid sid ? await db.UserSessions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == sid && x.RevokedUtc == null) : null;

        public static async Task<bool> HasStepUpAsync(AppDbContext db, ClaimsPrincipal user)
        {
            var s = await CurrentAsync(db, user);
            return s != null && SessionRules.StepUpValid(s.StepUpUntilUtc, DateTime.UtcNow);
        }

        public static async Task<DateTime?> GrantStepUpAsync(AppDbContext db, IConfiguration cfg, Guid sid)
        {
            var until = DateTime.UtcNow.Add(AuthSettings.StepUpDuration(cfg));
            var n = await db.UserSessions.Where(x => x.Id == sid && x.RevokedUtc == null)
                .ExecuteUpdateAsync(u => u.SetProperty(x => x.StepUpUntilUtc, until));
            Evict(sid);
            return n == 1 ? until : null;
        }

        // ------------------------------------------------------------------ alerts
        // A security message to the account owner (e-mail + phone, sent in the background by
        // AccountMaintenanceService). throttleKey: at most one such alert per user per hour.
        private static readonly ConcurrentDictionary<string, DateTime> AlertThrottle = new();

        public static async Task AlertAsync(AppDbContext db, IConfiguration cfg, ApplicationUser u, Func<string, string, string> bodyEn, Func<string, string, string> bodyAr,
            string linkPath, string linkEn, string linkAr, string throttleKey = null)
        {
            try
            {
                if (throttleKey != null)
                {
                    var k = u.Id + ":" + throttleKey;
                    var now = DateTime.UtcNow;
                    if (AlertThrottle.TryGetValue(k, out var last) && now - last < TimeSpan.FromHours(1)) return;
                    AlertThrottle[k] = now;
                    if (AlertThrottle.Count > 50000) AlertThrottle.Clear();
                }
                var toEmail = ContactChanges.IsRealEmail(u.Email) ? u.Email : null;
                var toPhone = string.IsNullOrWhiteSpace(u.PhoneNumberWithCode) ? u.PhoneNumberE164 : u.PhoneNumberWithCode;
                if (toEmail == null && string.IsNullOrWhiteSpace(toPhone)) return;
                var lang = SecurityAlerts.Lang();
                var ar = lang == "ar";
                var app = cfg["SettingName"] ?? "Hyve App";
                var name = string.IsNullOrWhiteSpace(u.FirstName) ? (u.FullName ?? "").Split(' ')[0] : u.FirstName;
                var link = linkPath == null ? null : AppLinks.Link(linkPath);
                var body = (ar ? bodyAr : bodyEn)(name, app);
                var support = ContactChanges.SupportLine(ar);
                if (support != null) body += "\n\n" + support;
                body += "\n\n" + app;
                SecurityAlerts.Enqueue(new SecurityAlert
                {
                    ToPhone = toPhone, ToEmail = toEmail, Language = lang,
                    Subject = ar ? $"تنبيه أمني · {app}" : $"Security alert · {app}",
                    Body = body,
                    LinkUrl = link, LinkLabel = link == null ? null : (ar ? linkAr : linkEn),
                });
                await db.SaveChangesAsync();
            }
            catch { /* an alert never breaks the action */ }
        }

        private static async Task QueueAlertAsync(AppDbContext db, IConfiguration cfg, ApplicationUser u, UserSession s, bool newDevice)
        {
            var toEmail = ContactChanges.IsRealEmail(u.Email) ? u.Email : null;
            var toPhone = string.IsNullOrWhiteSpace(u.PhoneNumberWithCode) ? u.PhoneNumberE164 : u.PhoneNumberWithCode;
            if (toEmail == null && string.IsNullOrWhiteSpace(toPhone)) return;
            var lang = SecurityAlerts.Lang();
            var ar = lang == "ar";
            var app = cfg["SettingName"] ?? "Hyve App";
            var name = string.IsNullOrWhiteSpace(u.FirstName) ? (u.FullName ?? "").Split(' ')[0] : u.FirstName;
            var when = DateTimeUtility.Local(DateTime.UtcNow);
            var link = AppLinks.Link("profile#sessions");
            var where = $"{s.DeviceName}{(string.IsNullOrWhiteSpace(s.LastIp) ? "" : " · IP " + s.LastIp)} · {when}";

            var body = newDevice
                ? (ar
                    ? $"مرحباً {name}،\n\nتم تسجيل الدخول إلى حسابك على {app} من جهاز جديد:\n{where}\n\nإذا كنت أنت، لا داعي لأي إجراء. إذا لم تكن أنت، غيّر كلمة المرور وسجّل الخروج من الأجهزة الأخرى فوراً."
                    : $"Hello {name},\n\nThere was a new sign-in to your {app} account:\n{where}\n\nIf this was you, there's nothing to do. If it wasn't, change your password and sign out the other devices right away.")
                : (ar
                    ? $"مرحباً {name}،\n\nلاحظنا استخدام نسخة من تسجيل دخولك على جهاز ({s.DeviceName}) فقمنا بتسجيل خروجه لحماية حسابك على {app}.\n\nإذا لم تقم بذلك، ننصحك بتغيير كلمة المرور."
                    : $"Hello {name},\n\nWe saw a copy of your sign-in on {s.DeviceName} being used, so we signed that device out to protect your {app} account.\n\nIf this wasn't you, we recommend changing your password.");
            var support = ContactChanges.SupportLine(ar);
            if (support != null) body += "\n\n" + support;
            body += "\n\n" + app;

            SecurityAlerts.Enqueue(new SecurityAlert
            {
                ToPhone = toPhone, ToEmail = toEmail, Language = lang,
                Subject = ar ? $"تنبيه أمني · {app}" : $"Security alert · {app}",
                Body = body,
                LinkUrl = link, LinkLabel = link == null ? null : (ar ? "مراجعة الأجهزة" : "Review your devices"),
            });
            await db.SaveChangesAsync();
        }
    }
}
