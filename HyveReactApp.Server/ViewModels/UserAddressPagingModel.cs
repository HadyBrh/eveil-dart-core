
using HyveReactApp.Models;
using HyveReactApp.Modules;

namespace HyveReactApp.ViewModels
{
    public class UserAddressPagingModel : PagingModel<ItemAddress>
    {
        public Guid? id { get; set; }
    }
}
