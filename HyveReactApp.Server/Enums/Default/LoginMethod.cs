using System.ComponentModel;

namespace HyveReactApp.Enums
{
    // How a user authenticates. Which of these are permitted is controlled per-site by the
    // Setting flags (AllowEmailPasswordLogin / AllowPhonePasswordLogin / AllowEmailOtpLogin /
    // AllowPhoneOtpLogin). The client sends the chosen method; the server always re-checks it is
    // allowed before acting.
    public enum LoginMethod
    {
        [Description("Email + Password")] EmailPassword = 0,
        [Description("Phone + Password")] PhonePassword = 1,
        // Passwordless — a one-time code emailed to the user IS the credential.
        [Description("Email OTP")] EmailOtp = 2,
        // Passwordless — a one-time code sent to the phone IS the credential.
        [Description("Phone OTP")] PhoneOtp = 3,
    }
}
