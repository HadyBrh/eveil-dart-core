namespace HyveReactApp.ViewModels
{
    public class Register
    {
        public Guid Id { get; set; }
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public DateTime DateOfBirth { get; set; }
        public string Email { get; set; }
        public string Password { get; set; }
        public List<string> Roles { get; set; }
        public Guid CountryId { get; set; }
        public string CountryCode { get; set; }
        public string PhoneNumberCode { get; set; }
        public string PhoneNumber { get; set; }
        public string PhoneNumberWithCode { get; set; }
        public bool EmailConfirmed { get; set; }
        public bool PhoneNumberConfirmed { get; set; }
    }

    // Public self-signup payload (decrypted). Role and confirmation flags are NOT trusted from
    // the client — the server always assigns the Customer role and drives verification.
    public class RegisterRequest
    {
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public DateTime DateOfBirth { get; set; }
        public string Email { get; set; }
        public string Password { get; set; }
        public string CountryCode { get; set; }
        public string PhoneNumberCode { get; set; }
        public string PhoneNumber { get; set; }
        public string PhoneNumberWithCode { get; set; }
        public LoginContext Context { get; set; }
        // true = sign-up from the shop (always open to customers); false = the dashboard sign-up page
        public bool FromShop { get; set; }
    }
}
