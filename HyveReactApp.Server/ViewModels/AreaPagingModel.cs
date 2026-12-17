
using HyveReactApp.Models;
using HyveReactApp.Modules;

namespace HyveReactApp.ViewModels
{
    public class AreaPagingModel : PagingModel<Area>
    {
        public Guid? CountryId { get; set; }
        public Guid? StateId { get; set; }
        public Guid? CityId { get; set; }
    }
}
