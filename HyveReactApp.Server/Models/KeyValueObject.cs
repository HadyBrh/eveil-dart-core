namespace HyveReactApp.Models
{
    public class KeyValueObject
    {
        public string name { get; set; }

        public string title
        {
            get
            {
                return this.name;
            }
        }

        public string id { get; set; }
        public string uiclass { get; set; }
        public string description { get; set; }
        public string Image { get; set; }
        public object Data { get; set; }
        public bool disabled { get; set; }
        public bool selected { get; set; }
        public int index { get; set; }

        public KeyValueObject()
        { }

        public KeyValueObject(string id, string name)
        {
            this.id = id;
            this.name = name;
        }

        public KeyValueObject(string id, string name, object data)
            : this(id, name)
        {
            this.Data = data;
        }

        public KeyValueObject(Guid id, string name)
        {
            this.id = id.ToString();
            this.name = name;
        }

        public KeyValueObject(Guid id, string name, object data)
            : this(id, name)
        {
            this.Data = data;
        }
    }
}
