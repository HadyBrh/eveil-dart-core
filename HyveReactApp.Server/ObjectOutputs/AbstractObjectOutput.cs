namespace HyveReactApp.ObjectOutputs
{
    public abstract class AbstractObjectOutput<T> where T : class
    {
        public Guid? CurrentLangId { get; set; }
        public abstract IEnumerable<object> Web(List<T> items);
        public abstract object Web(T item);

        public abstract IEnumerable<object> Mobile(List<T> items);
        public abstract object Mobile(T item);
    }
}
