using System.ComponentModel;

namespace HyveReactApp.Enums
{
    public enum LoginResult
    {
        [Description("Success")]
        Success = 0,
        [Description("VerificationRequired")]
        VerificationRequired = 1,
        [Description("Failed")]
        Failed = 2,
        // The account was locked after too many failures (or a sign-in was refused because it is locked).
        [Description("Locked")]
        Locked = 3,
        // The IP was blocked after too many failures (or a sign-in was refused because it is blocked).
        [Description("Blocked IP")]
        BlockedIp = 4,
    }
}
