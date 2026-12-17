using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class Notification : Entity<Notification>
    {
        [Key]
        public override Guid Id { get; set; }

        public string Title { get; set; }
        public string Body { get; set; }
        public string DataJson { get; set; }
        public string Topic { get; set; }

        [ForeignKey("CreatedByUser")]
        public Guid CreatedByUserId { get; set; }
        public virtual ApplicationUser CreatedByUser { get; set; }

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Title;
        }

        public override Guid GetId()
        {
            return base.GetId();
        }

        public override void Initialize()
        {
            base.Initialize();
        }

        public override void SetId()
        {
            throw new NotImplementedException();
        }

        public override void Update(Notification item)
        {
            this.Title = item.Title;
            this.Body = item.Body;
            this.DataJson = item.DataJson;
            this.Topic = item.Topic;
            this.CreatedByUserId = item.CreatedByUserId;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
