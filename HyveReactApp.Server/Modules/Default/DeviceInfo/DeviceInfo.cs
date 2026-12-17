using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HyveReactApp.Modules
{
    public class DeviceInfo : Entity<DeviceInfo>
    {
        [Key]
        public override Guid Id { get; set; }

        public string DeviceId { get; set; }
        public string Model { get; set; }
        public string Manufacturer { get; set; }
        public string Name { get; set; }
        public string Version { get; set; }
        public string Platform { get; set; }
        public string Type { get; set; }
        public string Token { get; set; }
        public string AppVersion { get; set; }
        public string AppBuildNumber { get; set; }
        public DateTime LastLoginDate { get; set; }

        [ForeignKey("User")]
        public Guid UserId { get; set; }
        public virtual ApplicationUser User { get; set; }

        public override object CloneAsObject()
        {
            throw new NotImplementedException();
        }

        public override string GetDisplay()
        {
            return this.Name;
        }

        public override Guid GetId()
        {
            return base.GetId();
        }

        public override void Initialize()
        {
            base.Initialize();
            this.LastLoginDate = DateTime.UtcNow;
        }

        public override void SetId()
        {
            throw new NotImplementedException();
        }

        public override void Update(DeviceInfo item)
        {
            this.Name = item.Name;
            this.DeviceId = item.DeviceId;
            this.UserId = item.UserId;
            this.Model = item.Model;
            this.Manufacturer = item.Manufacturer;
            this.Version = item.Version;
            this.Platform = item.Platform;
            this.Type = item.Type;
            this.Token = item.Token;
            this.AppVersion = item.AppVersion;
            this.AppBuildNumber = item.AppBuildNumber;
            this.LastLoginDate = DateTime.UtcNow;
            this.IsDisabled = item.IsDisabled;
            this.IsDeleted = item.IsDeleted;
            this.DateUpdated = DateTime.UtcNow;
        }
    }
}
