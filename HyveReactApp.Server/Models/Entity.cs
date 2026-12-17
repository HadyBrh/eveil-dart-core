using System.ComponentModel.DataAnnotations.Schema;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Models
{
    public abstract class Entity<T> where T : class
    {
        public Entity() { }

        public virtual Guid Id { get; set; }
        public int Index { get; set; }
        public DateTime DateCreated { get; set; }
        public DateTime DateUpdated { get; set; }
        public bool IsDeleted { get; set; }
        public bool IsDisabled { get; set; }
        public string ExtraData { get; set; }
        public string SerialNumber { get; set; }

        [Timestamp]
        public byte[] ChangeTracker { get; set; }
        [NotMapped]
        public virtual string ChangeTracker64 { get; set; }
        [NotMapped]
        public Dictionary<string, Dictionary<Guid, string>> Translations { get; set; }

        public abstract object CloneAsObject();
        public abstract string GetDisplay();
        public virtual Guid GetId()
        {
            return this.Id;
        }

        public virtual void Initialize()
        {
            Id = Guid.NewGuid();
            SerialNumber = Id.ToString().Split('-')[0];
            DateCreated = DateTime.UtcNow;
            DateUpdated = DateTime.UtcNow;
            IsDeleted = false;
            IsDisabled = false;
        }

        public abstract void SetId();
        public virtual void Update(T item)
        {
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
