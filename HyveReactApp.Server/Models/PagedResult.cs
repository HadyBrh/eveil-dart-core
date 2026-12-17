namespace HyveReactApp.Models
{
    public class PagedResult<T>
    {
        public int TotalCount { get; set; }
        public virtual List<T> Items { get; set; }
        public int PageNumber { get; set; }
        public int PageSize { get; set; }
    }
}
