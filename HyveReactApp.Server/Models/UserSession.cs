using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Models
{
    // One sign-in on one device (a browser or a mobile app install). Every request is checked against
    // its row (Helpers/Sessions.cs), so signing out, disabling / deleting the user, a password change,
    // "sign out other devices" etc. end it at once — for the website cookie AND the mobile tokens.
    public class UserSession
    {
        [Key]
        public Guid Id { get; set; }
        public Guid UserId { get; set; }

        /// <summary>"Web" (cookie) or "Mobile" (access JWT + rotating refresh token).</summary>
        [MaxLength(10)] public string Kind { get; set; }
        /// <summary>How it signed in: Password, Otp, Verify, Signup, Existing (a cookie from before sessions).</summary>
        [MaxLength(20)] public string Method { get; set; }
        public bool RememberMe { get; set; }

        // device (shown in Profile → Devices & sessions)
        [MaxLength(120)] public string DeviceName { get; set; }
        [MaxLength(60)] public string Browser { get; set; }
        [MaxLength(60)] public string OS { get; set; }
        [MaxLength(30)] public string Platform { get; set; }
        [MaxLength(512)] public string UserAgent { get; set; }
        [MaxLength(64)] public string CreatedIp { get; set; }
        [MaxLength(64)] public string LastIp { get; set; }

        public DateTime CreatedUtc { get; set; }
        public DateTime LastSeenUtc { get; set; }
        /// <summary>Ends when not used until then (moves forward while the session is used).</summary>
        public DateTime IdleExpiresUtc { get; set; }
        /// <summary>Hard limit: the user signs in again after this, however active.</summary>
        public DateTime AbsoluteExpiresUtc { get; set; }
        /// <summary>Mobile: when the newest access token was issued (older ones stop working shortly after).</summary>
        public DateTime? AccessIssuedUtc { get; set; }
        /// <summary>"Confirmed it's you" with a code until then (sensitive actions allowed — Auth:StepUpMinutes).</summary>
        public DateTime? StepUpUntilUtc { get; set; }

        public DateTime? RevokedUtc { get; set; }
        /// <summary>SessionRules.Reason* — SignedOut, SignedOutElsewhere, PasswordChanged, PasswordReset, AccountDisabled, …</summary>
        [MaxLength(40)] public string RevokedReason { get; set; }
    }

    // A password change asked for from a NEW sign-in (younger than Auth:NewSessionHours): it waits
    // Auth:PasswordHoldHours, the owner is alerted and can cancel it ("Not me"). Only the new
    // password's HASH is kept (Identity's hasher), never the password.
    public class PasswordChangeRequest
    {
        [Key]
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        /// <summary>The session that asked (stays signed in when it is applied; signed out when cancelled).</summary>
        public Guid? SessionId { get; set; }
        [MaxLength(120)] public string DeviceName { get; set; }
        [MaxLength(64)] public string Ip { get; set; }
        public string PasswordHash { get; set; }
        /// <summary>SHA-256 of the "Not me — cancel" link token.</summary>
        [MaxLength(64)] public string CancelTokenHash { get; set; }
        public DateTime CreatedUtc { get; set; }
        public DateTime AppliesAtUtc { get; set; }
        /// <summary>Pending, Applied, Cancelled</summary>
        [MaxLength(20)] public string Status { get; set; }
        public DateTime? ResolvedUtc { get; set; }
    }

    // Mobile refresh tokens: each works ONCE and is replaced at every refresh (rotation). Only the
    // SHA-256 of the token is stored, never the token itself.
    public class UserSessionToken
    {
        [Key]
        public Guid Id { get; set; }
        public Guid SessionId { get; set; }
        [MaxLength(64)] public string TokenHash { get; set; }
        public DateTime CreatedUtc { get; set; }
        public DateTime ExpiresUtc { get; set; }
        /// <summary>Set when it was exchanged for the next token. Seen again later = a stolen copy.</summary>
        public DateTime? UsedUtc { get; set; }
    }
}
