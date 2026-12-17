namespace HyveReactApp.Models
{
    public class AppObject
    {
        public Guid Id { get; set; }
        public Guid Id2 { get; set; }
        public Guid? Id3 { get; set; }
        public string Search { get; set; }
        public string Data1 { get; set; }
        public string Data2 { get; set; }
        public string Data3 { get; set; }
        public string Data4 { get; set; }
        public string Data5 { get; set; }
        public string Data6 { get; set; }
        public int Int1 { get; set; }
        public int Int2 { get; set; }
        public int Int3 { get; set; }
        public int Int4 { get; set; }
        public int Int5 { get; set; }
        public int Int6 { get; set; }
        public DateTime? Date { get; set; }
        public object Obj1 { get; set; }
        public object Obj2 { get; set; }
        public List<string> StringList1 { get; set; }
        public List<string> StringList2 { get; set; }
        public List<Guid> GuidList1 { get; set; }
        public List<Guid> GuidList2 { get; set; }
        public bool BoolData { get; set; }
    }
}
