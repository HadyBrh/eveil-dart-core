using System.ComponentModel;

namespace HyveReactApp.Enums
{
    public enum VerificationType
    {
        [Description("Email")]
        Email = 0,
        [Description("Phone")]
        Phone = 1,
        [Description("PasswordReset")]
        PasswordReset = 2,
        // Change e-mail / phone: code to the CURRENT contact (prove it is you) …
        [Description("ContactConfirm")]
        ContactConfirm = 3,
        // … and code to the NEW contact (prove it is yours).
        [Description("ContactNew")]
        ContactNew = 4,
        // "Confirm it's you" before a sensitive action (sign out other devices, change password).
        [Description("StepUp")]
        StepUp = 5,
    }
}
