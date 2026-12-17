using HyveReactApp.Enums;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Models
{
    // IP + date index: the per-IP rate limit counts recent codes from one address.
    [Index(nameof(IpAddress), nameof(DateCreated))]
    public class VerificationCode : Entity<VerificationCode>
    {
        [Key]
        public override Guid Id { get; set; }

        [ForeignKey("User")]
        public Guid? UserId { get; set; }
        public virtual ApplicationUser User { get; set; }

        public string Code { get; set; }
        public DateTime ExpireAt { get; set; }
        public bool IsUsed { get; set; }
        public VerificationType Type { get; set; }
        // Who asked for the code (for the per-IP rate limit).
        [MaxLength(64)]
        public string IpAddress { get; set; }
        // Wrong tries against this code; it is cancelled at Settings.MaxWrongCodeAttempts.
        public int FailedAttempts { get; set; }

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Code;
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

        public override void Update(VerificationCode item)
        {
            this.UserId = item.UserId;
            this.Code = item.Code;
            this.ExpireAt = item.ExpireAt;
            this.IsUsed = item.IsUsed;
            this.Type = item.Type;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
