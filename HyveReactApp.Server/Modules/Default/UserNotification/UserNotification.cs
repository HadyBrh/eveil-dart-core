using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class UserNotification : Entity<UserNotification>
    {
        [Key]
        public override Guid Id { get; set; }

        public bool IsRead { get; set; }
        public DateTime ReadAt { get; set; }


        [ForeignKey("User")]
        public Guid UserId { get; set; }
        public virtual ApplicationUser User { get; set; }

        [ForeignKey("Notification")]
        public Guid NotificationId { get; set; }
        public virtual Notification Notification { get; set; }

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Id.ToString();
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

        public override void Update(UserNotification item)
        {
            this.IsRead = item.IsRead;
            this.ReadAt = item.ReadAt;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
