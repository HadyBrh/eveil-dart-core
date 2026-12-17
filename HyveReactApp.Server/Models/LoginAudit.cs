using HyveReactApp.Enums;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Models
{
    // IP + date index: failed sign-ins per IP are counted for the IP block.
    [Microsoft.EntityFrameworkCore.Index(nameof(IPAddress), nameof(DateCreated))]
    public class LoginAudit : Entity<LoginAudit>
    {
        [Key]
        public override Guid Id { get; set; }
        public Guid? UserId { get; set; }
        public string UserName { get; set; }
        public string Platform { get; set; }        // React, Flutter, MAUI
        public string DeviceType { get; set; }      // Web, Android, iOS
        public string OS { get; set; }               // Windows, Android 14, iOS 17
        public string Browser { get; set; }          // Chrome, Safari
        public string UserAgent { get; set; }
        [System.ComponentModel.DataAnnotations.MaxLength(64)]
        public string IPAddress { get; set; }
        public LoginResult Result { get; set; }
        public string FailureReason { get; set; }


        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Platform;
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

        public override void Update(LoginAudit item)
        {
            this.UserId = item.UserId;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
