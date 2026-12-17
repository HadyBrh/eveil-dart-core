using System.Security.Cryptography;
using System.Text;

namespace HyveReactApp.Helpers
{
    // The decisions behind sign-in sessions, with no database or web dependencies so every case is
    // unit tested (HyveReactApp.Tests/SessionRulesTests). Sessions.cs applies them.
    public static class SessionRules
    {
        public const string KindWeb = "Web";
        public const string KindMobile = "Mobile";

        // Why a session ended (UserSession.RevokedReason) — also sent to the app as the 401 "code".
        public const string ReasonSignedOut = "SignedOut";                 // the user signed out on this device
        public const string ReasonSignedOutElsewhere = "SignedOutElsewhere"; // ended from another device / "sign out others"
        public const string ReasonPasswordChanged = "PasswordChanged";
        public const string ReasonPasswordReset = "PasswordReset";
        public const string ReasonContactChanged = "ContactChanged";
        public const string ReasonContactUndo = "ContactUndo";
        public const string ReasonAccountDisabled = "AccountDisabled";
        public const string ReasonAccountDeleted = "AccountDeleted";
        public const string ReasonRolesChanged = "RolesChanged";
        public const string ReasonAdminSignOut = "AdminSignOut";
        public const string ReasonTokenReuse = "TokenReuse";               // a refresh token was used twice → stolen copy
        public const string ReasonPasswordCancelled = "PasswordChangeCancelled"; // owner said "not me" to its password change

        // ---------------------------------------------------------------- session state (every request)
        public enum Outcome { Valid, NotFound, Revoked, IdleExpired, AbsoluteExpired, UserInvalid, Superseded }

        public sealed class State
        {
            public bool Exists;
            public DateTime IdleExpiresUtc;
            public DateTime AbsoluteExpiresUtc;
            public DateTime? RevokedUtc;
            public bool UserActive;                // user exists, not deleted, not disabled
            public string Kind;
            public DateTime? AccessIssuedUtc;      // mobile: newest access token
        }

        /// <summary>After a refresh, the access token it replaced keeps working this long (requests on the way).</summary>
        public static readonly TimeSpan SupersededGrace = TimeSpan.FromSeconds(30);
        /// <summary>Token times are whole seconds and clocks differ a little.</summary>
        public static readonly TimeSpan IssueTolerance = TimeSpan.FromSeconds(2);

        /// <param name="tokenIssuedUtc">Mobile access token's issue time (null for the website cookie).</param>
        public static Outcome Evaluate(State s, DateTime nowUtc, DateTime? tokenIssuedUtc = null)
        {
            if (s == null || !s.Exists) return Outcome.NotFound;
            if (s.RevokedUtc.HasValue) return Outcome.Revoked;
            if (!s.UserActive) return Outcome.UserInvalid;
            if (s.AbsoluteExpiresUtc <= nowUtc) return Outcome.AbsoluteExpired;
            if (s.IdleExpiresUtc <= nowUtc) return Outcome.IdleExpired;
            // An older access token of a mobile session that has refreshed since → an old copy.
            if (tokenIssuedUtc.HasValue && s.AccessIssuedUtc.HasValue
                && tokenIssuedUtc.Value < s.AccessIssuedUtc.Value - IssueTolerance
                && nowUtc >= s.AccessIssuedUtc.Value + SupersededGrace)
                return Outcome.Superseded;
            return Outcome.Valid;
        }

        /// <summary>The 401 code the app receives for an outcome (it shows the matching message).</summary>
        public static string CodeOf(Outcome o, string revokedReason) => o switch
        {
            Outcome.IdleExpired => "SESSION_IDLE",
            Outcome.AbsoluteExpired => "SESSION_EXPIRED",
            Outcome.UserInvalid => "ACCOUNT_INACTIVE",
            Outcome.Superseded => "TOKEN_SUPERSEDED",
            Outcome.Revoked => revokedReason switch
            {
                ReasonSignedOut => "SIGNED_OUT",
                ReasonPasswordChanged or ReasonPasswordReset => "PASSWORD_CHANGED",
                ReasonAccountDisabled or ReasonAccountDeleted => "ACCOUNT_INACTIVE",
                _ => "SESSION_REVOKED",
            },
            _ => "SESSION_ENDED",
        };

        /// <summary>The next idle expiry when the session is used: now + idle, never past the hard limit.</summary>
        public static DateTime NextIdle(DateTime nowUtc, TimeSpan idle, DateTime absoluteUtc)
        {
            var next = nowUtc.Add(idle);
            return next < absoluteUtc ? next : absoluteUtc;
        }

        /// <summary>LastSeen / idle are written at most once a minute per session (not on every request).</summary>
        public static bool ShouldTouch(DateTime lastSeenUtc, DateTime nowUtc) => nowUtc - lastSeenUtc >= TimeSpan.FromSeconds(60);

        // ---------------------------------------------------------------- someone else on the account
        // A NEW sign-in (younger than Auth:NewSessionHours) may only end sessions that are newer than
        // itself (or itself). So a friend / a stolen password can't sign the owner out; the owner, on
        // the older session, can sign them out. (Telegram's rule.)

        public static bool IsNew(DateTime createdUtc, DateTime nowUtc, TimeSpan newAge) => nowUtc - createdUtc < newAge;

        public static bool CanEnd(DateTime currentCreatedUtc, DateTime targetCreatedUtc, DateTime nowUtc, TimeSpan newAge) =>
            !IsNew(currentCreatedUtc, nowUtc, newAge) || targetCreatedUtc >= currentCreatedUtc;

        /// <summary>Whole hours until a new sign-in may end older sessions (0 when it already can).</summary>
        public static int HoursUntilTrusted(DateTime createdUtc, DateTime nowUtc, TimeSpan newAge)
        {
            var left = createdUtc + newAge - nowUtc;
            return left <= TimeSpan.Zero ? 0 : (int)Math.Ceiling(left.TotalHours);
        }

        /// <summary>"Confirmed it's you" recently enough for a sensitive action.</summary>
        public static bool StepUpValid(DateTime? untilUtc, DateTime nowUtc) => untilUtc.HasValue && untilUtc.Value > nowUtc;

        /// <summary>A password change from a new sign-in waits (the owner can cancel it).</summary>
        public static bool PasswordChangeWaits(DateTime? currentCreatedUtc, DateTime nowUtc, TimeSpan newAge) =>
            currentCreatedUtc == null || IsNew(currentCreatedUtc.Value, nowUtc, newAge);

        // ---------------------------------------------------------------- refresh tokens (mobile)
        public enum RefreshOutcome { NotFound, Valid, Expired, SessionEnded, ReuseInGrace, ReuseDetected }

        public sealed class TokenState
        {
            public bool Exists;
            public DateTime ExpiresUtc;
            public DateTime? UsedUtc;
            public Outcome Session;   // Evaluate() of its session
        }

        public static RefreshOutcome EvaluateRefresh(TokenState t, DateTime nowUtc, TimeSpan reuseGrace)
        {
            if (t == null || !t.Exists) return RefreshOutcome.NotFound;
            if (t.Session != Outcome.Valid && t.Session != Outcome.IdleExpired) return RefreshOutcome.SessionEnded;
            if (t.UsedUtc.HasValue)
                // Same app sending two refreshes at once → fine; a copy used later → stolen.
                return nowUtc - t.UsedUtc.Value <= reuseGrace ? RefreshOutcome.ReuseInGrace : RefreshOutcome.ReuseDetected;
            if (t.ExpiresUtc <= nowUtc || t.Session == Outcome.IdleExpired) return RefreshOutcome.Expired;
            return RefreshOutcome.Valid;
        }

        /// <summary>A new refresh token: 256 random bits, base64url.</summary>
        public static string NewToken()
        {
            var bytes = RandomNumberGenerator.GetBytes(32);
            return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        }

        /// <summary>The only form stored: SHA-256 hex.</summary>
        public static string Hash(string token) =>
            Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes((token ?? "").Trim())));

        // ---------------------------------------------------------------- device names
        public static string BrowserOf(string ua)
        {
            ua ??= "";
            if (ua.Contains("Edg/")) return "Edge";
            if (ua.Contains("OPR/") || ua.Contains("Opera")) return "Opera";
            if (ua.Contains("SamsungBrowser/")) return "Samsung Internet";
            if (ua.Contains("Firefox/") || ua.Contains("FxiOS/")) return "Firefox";
            if (ua.Contains("CriOS/") || (ua.Contains("Chrome/") && !ua.Contains("Chromium/"))) return "Chrome";
            if (ua.Contains("Safari/") && ua.Contains("Version/")) return "Safari";
            if (ua.Contains("Dart/") || ua.Contains("okhttp")) return "App";
            return string.IsNullOrWhiteSpace(ua) ? null : "Browser";
        }

        public static string OsOf(string ua)
        {
            ua ??= "";
            if (ua.Contains("iPhone")) return "iPhone";
            if (ua.Contains("iPad")) return "iPad";
            if (ua.Contains("Android")) return "Android";
            if (ua.Contains("Windows")) return "Windows";
            if (ua.Contains("Mac OS X") || ua.Contains("Macintosh")) return "macOS";
            if (ua.Contains("CrOS")) return "ChromeOS";
            if (ua.Contains("Linux")) return "Linux";
            return null;
        }

        /// <summary>"Chrome · Windows", "App · Android" …</summary>
        public static string DeviceName(string kind, string ua, string contextOs, string contextDeviceType)
        {
            if (kind == KindMobile)
            {
                var os = FirstReal(contextDeviceType, contextOs, OsOf(ua)) ?? "Mobile";
                return $"App · {os}";
            }
            var b = BrowserOf(ua) ?? "Browser";
            var o = OsOf(ua);
            return o == null ? b : $"{b} · {o}";
        }

        private static string FirstReal(params string[] v) =>
            v.FirstOrDefault(x => !string.IsNullOrWhiteSpace(x) && !x.Equals("Web", StringComparison.OrdinalIgnoreCase));

        /// <summary>Which kind a sign-in is, from the login context (the website sends Platform "React").</summary>
        public static string KindOf(string platform, string deviceType)
        {
            if (string.Equals(platform, "Flutter", StringComparison.OrdinalIgnoreCase)) return KindMobile;
            if (deviceType != null && (deviceType.Equals("Android", StringComparison.OrdinalIgnoreCase) || deviceType.Equals("iOS", StringComparison.OrdinalIgnoreCase)))
                return KindMobile;
            return KindWeb;
        }
    }
}
