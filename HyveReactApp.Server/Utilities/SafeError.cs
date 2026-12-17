namespace HyveReactApp.Utilities
{
    // What the browser sees when an endpoint fails unexpectedly.
    // Development: the real message (helps debugging). Production: a generic sentence — real
    // exception text (SQL errors, table / file names) helps attackers map the system.
    // Intentional, user-facing messages thrown as plain Exception / InvalidOperationException /
    // ArgumentException are kept, so existing validation texts still reach the user.
    public static class SafeError
    {
        public static bool ShowDetails { get; set; }

        public const string Generic = "Something went wrong. Please try again, or contact support if it keeps happening.";

        public static string Of(Exception ex)
        {
            if (ex == null) return Generic;
            if (ShowDetails) return ex.Message;
            var t = ex.GetType();
            var intentional = t == typeof(Exception) || t == typeof(InvalidOperationException) || t == typeof(ArgumentException);
            return intentional && !string.IsNullOrWhiteSpace(ex.Message) && ex.InnerException == null ? ex.Message : Generic;
        }
    }

    public static class SecurityDefaults
    {
        // Rate-limit policy names (Program.cs → AddRateLimiter).
        public const string AuthPolicy = "auth";
        public const string SignupPolicy = "signup";
    }
}
