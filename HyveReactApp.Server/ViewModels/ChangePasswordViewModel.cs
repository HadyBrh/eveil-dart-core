namespace HyveReactApp.ViewModels
{
    public class ChangePasswordViewModel
    {
        public string UserId { get; set; }
        public string NewPassword { get; set; }
    }

    // Self-service password change: the logged-in user proves ownership with their
    // current password before setting a new one. Sent encrypted inside AppObject.Data1.
    public class ChangeMyPasswordRequest
    {
        public string CurrentPassword { get; set; }
        public string NewPassword { get; set; }
    }
}
