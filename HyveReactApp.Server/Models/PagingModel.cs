namespace HyveReactApp.Models
{
    public class PagingModel<T>
    {
        public string Search { get; set; } = string.Empty;
        public string SerialNumber { get; set; } = string.Empty;
        public int PageNumber { get; set; } = 1;
        public int PageSize { get; set; } = 10;
        public int TotalCount { get; set; }
        public IEnumerable<object> Items { get; set; }

        public string FilterColumn { get; set; }
        public string FilterValue { get; set; }
    }
}
