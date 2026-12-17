
using HyveReactApp.Models;
using HyveReactApp.Modules;

namespace HyveReactApp.ViewModels
{
    public class StatePagingModel : PagingModel<State>
    {
        public Guid? CountryId { get; set; }
    }
}
