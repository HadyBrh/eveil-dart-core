namespace HyveReactApp.ViewModels
{
    public class Login
    {
        // The login identifier — an email address or a phone number (international digits).
        // `Email` is kept for backward compatibility; `Identifier` takes precedence when set.
        public string Identifier { get; set; }
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public LoginContext Context { get; set; }
        // false = the website cookie ends when the browser closes (default true)
        public bool? RememberMe { get; set; }
    }

    // Passwordless one-time-code login: step 1 requests a code, step 2 submits it.
    public class OtpLoginRequest
    {
        public string Identifier { get; set; }         // email or phone number
        public string Method { get; set; }             // "EmailOtp" | "PhoneOtp"
    }

    public class OtpLoginVerify
    {
        public string Identifier { get; set; }
        public string Code { get; set; }
        public string Method { get; set; }             // "EmailOtp" | "PhoneOtp"
        public LoginContext Context { get; set; }
        public bool? RememberMe { get; set; }
    }

    public class LoginContext
    {
        public string Platform { get; set; }   // React / Flutter
        public string DeviceType { get; set; } // Web / Android / iOS
        public string OS { get; set; }
        public string Browser { get; set; }
    }
}
