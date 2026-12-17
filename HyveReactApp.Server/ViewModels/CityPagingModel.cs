
using HyveReactApp.Models;
using HyveReactApp.Modules;

namespace HyveReactApp.ViewModels
{
    public class CityPagingModel : PagingModel<City>
    {
        public Guid? CountryId { get; set; }
        public Guid? StateId { get; set; }
    }
}
