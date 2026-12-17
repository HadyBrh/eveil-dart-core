
using HyveReactApp.Models;

namespace HyveReactApp.ViewModels
{
    public class UserPagingModel : PagingModel<ApplicationUser>
    {
        public string FullName { get; set; }
        public string Email { get; set; }
        public string PhoneNumber { get; set; }
        public Guid? CountryId { get; set; }
        public List<string> Roles { get; set; }
        public DateTime? DateOfBirth { get; set; }
    }
}
