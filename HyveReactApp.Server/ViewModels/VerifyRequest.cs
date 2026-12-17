
namespace HyveReactApp.ViewModels
{
    public class VerifyAccountRequest
    {
        public Guid UserId { get; set; }
        public string EmailCode { get; set; }
        public string PhoneCode { get; set; }
        // Only used when TwoFactorMode = BasedOnLoginType: which channel the user logged in with
        // ("Email" or "Phone"), so verify demands a code of that type. A wrong value cannot grant
        // access — the user can only ever produce a valid code for the channel a code was sent to.
        public string TwoFactorChannel { get; set; }
        public LoginContext Context { get; set; }
        public bool? RememberMe { get; set; }
    }

    public class ResendVerificationRequest
    {
        public Guid UserId { get; set; }
        public bool ResendEmail { get; set; }
        public bool ResendPhone { get; set; }
    }

    public class VerificationRateLimitResult
    {
        public bool IsBlocked { get; set; }
        public string ErrorMessageKey { get; set; }
        public TimeSpan? RetryAfter { get; set; }
    }

    public class ForgotPasswordRequest
    {
        // Legacy: older clients send only Email.
        public string Email { get; set; }
        // Email address or phone number.
        public string Identifier { get; set; }
        // Only for PasswordResetMode.UserChoice: "Email" or "Phone".
        public string Channel { get; set; }
    }

    public class ResetPasswordRequest
    {
        public string Email { get; set; }
        public string Identifier { get; set; }
        public string Code { get; set; }
        public string NewPassword { get; set; }
    }

    public class VerifyResetCodeRequest
    {
        public string Email { get; set; }
        public string Identifier { get; set; }
        public string Code { get; set; }
    }
}
