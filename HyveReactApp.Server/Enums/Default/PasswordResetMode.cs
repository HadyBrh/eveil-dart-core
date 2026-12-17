using System.ComponentModel;

namespace HyveReactApp.Enums
{
    // Where the "forgot password" code is sent (Settings → Sign-in & security).
    // If the chosen channel is missing on the account (e.g. no phone), the other one is used,
    // so nobody is locked out of resetting their password.
    public enum PasswordResetMode
    {
        // Email only (the original behaviour).
        [Description("Email")] Email = 0,
        // Phone (SMS / WhatsApp gateway) only.
        [Description("Phone")] Phone = 1,
        // (2 was "Email and phone" — removed, merged into UserChoice.)
        // The user picks Email or Phone in the forgot-password window: they type that one and the
        // code is sent there (email, or phone).
        [Description("Email or phone (user chooses)")] UserChoice = 3,
    }
}
