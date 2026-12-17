namespace HyveReactApp.Utilities
{
    // Sign-in lifetimes, all under "Auth" in appsettings (missing / invalid values → defaults):
    //
    //   "Auth": {
    //     "Web":    { "IdleMinutes": 1440, "AbsoluteMinutes": 43200, "IdleWarningSeconds": 60 },
    //     "Mobile": { "AccessMinutes": 15, "RefreshIdleMinutes": 43200, "AbsoluteMinutes": 129600 },
    //     "ClockSkewSeconds": 30, "ReuseGraceSeconds": 30, "NewDeviceAlert": true
    //   }
    //
    // Older keys still work as fallbacks: Auth:DashboardSessionMinutes (→ Web:IdleMinutes) and
    // Jwt:ExpireMinutes (→ Mobile:AccessMinutes). appsettings.json is re-read when saved.
    public static class AuthSettings
    {
        private const int MaxMinutes = 365 * 24 * 60;

        // ---- website (cookie session)
        public static int WebIdleMinutes(IConfiguration c) =>
            Minutes(c["Auth:Web:IdleMinutes"]) ?? Minutes(c["Auth:DashboardSessionMinutes"]) ?? 24 * 60;

        // A hard limit; when it is shorter than IdleMinutes it wins (= a fixed session length).
        public static int WebAbsoluteMinutes(IConfiguration c) =>
            Minutes(c["Auth:Web:AbsoluteMinutes"]) ?? 30 * 24 * 60;

        public static int WebIdleWarningSeconds(IConfiguration c) =>
            int.TryParse(c["Auth:Web:IdleWarningSeconds"], out var s) && s >= 0 ? Math.Min(s, 600) : 60;

        // ---- mobile (access JWT + refresh token)
        public static int MobileAccessMinutes(IConfiguration c) =>
            Minutes(c["Auth:Mobile:AccessMinutes"]) ?? Minutes(c["Jwt:ExpireMinutes"]) ?? 15;

        public static int MobileRefreshIdleMinutes(IConfiguration c) =>
            Minutes(c["Auth:Mobile:RefreshIdleMinutes"]) ?? 30 * 24 * 60;

        public static int MobileAbsoluteMinutes(IConfiguration c) =>
            Minutes(c["Auth:Mobile:AbsoluteMinutes"]) ?? 90 * 24 * 60;

        // ---- shared
        public static int ClockSkewSeconds(IConfiguration c) =>
            int.TryParse(c["Auth:ClockSkewSeconds"], out var s) && s >= 0 ? Math.Min(s, 300) : 30;

        public static int ReuseGraceSeconds(IConfiguration c) =>
            int.TryParse(c["Auth:ReuseGraceSeconds"], out var s) && s >= 0 ? Math.Min(s, 120) : 30;

        // ---- protection against someone else using the account (a friend, a stolen password)
        /// <summary>A sign-in younger than this can't end older sessions and its password change waits. Default 24 h.</summary>
        public static TimeSpan NewSessionAge(IConfiguration c) => TimeSpan.FromHours(Hours(c["Auth:NewSessionHours"], 24));

        /// <summary>After "confirm it's you" (a code), sensitive actions are allowed this long. Default 10 min.</summary>
        public static TimeSpan StepUpDuration(IConfiguration c) => TimeSpan.FromMinutes(Hours(c["Auth:StepUpMinutes"], 10));

        /// <summary>How long a password change from a new sign-in waits (owner can cancel). Default 24 h.</summary>
        public static TimeSpan PasswordHold(IConfiguration c) => TimeSpan.FromHours(Hours(c["Auth:PasswordHoldHours"], 24));

        // decimals allowed (0.5 = half); 0 / invalid → the default; max one year
        private static double Hours(string raw, double fallback) =>
            double.TryParse(raw, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var v) && v > 0 ? Math.Min(v, 8760) : fallback;

        public static bool NewDeviceAlert(IConfiguration c) =>
            !bool.TryParse(c["Auth:NewDeviceAlert"], out var b) || b;

        // Kept for older callers: the mobile access-token lifetime.
        public static int MobileTokenMinutes(IConfiguration c) => MobileAccessMinutes(c);

        private static int? Minutes(string raw) =>
            int.TryParse(raw, out var m) && m > 0 ? Math.Min(m, MaxMinutes) : null;
    }
}
