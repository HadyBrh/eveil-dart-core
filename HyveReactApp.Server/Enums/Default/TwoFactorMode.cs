using System.ComponentModel;

namespace HyveReactApp.Enums
{
    // Second-factor challenge applied AFTER a successful PASSWORD login. Passwordless OTP logins
    // are self-verifying (the login code already proves channel ownership) and are not challenged
    // again. See AccountController.Login / Verify.
    public enum TwoFactorMode
    {
        // No second factor — sign in directly once the password is correct.
        [Description("Off")] Off = 0,
        // Always require an emailed one-time code, every login.
        [Description("Email")] Email = 1,
        // Always require a phone one-time code, every login.
        [Description("Phone")] Phone = 2,
        // Match the channel the user logged in with: email identifier → email code; phone identifier → phone code.
        [Description("Based on Login Type")] BasedOnLoginType = 3,
    }
}
