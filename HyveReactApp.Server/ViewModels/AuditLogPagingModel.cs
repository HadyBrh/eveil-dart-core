using HyveReactApp.Models;

namespace HyveReactApp.ViewModels
{
    public class AuditLogPagingModel : PagingModel<AuditLog>
    {
        public string TableName { get; set; }
        public string Action { get; set; }
        public string UserName { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
    }
}
