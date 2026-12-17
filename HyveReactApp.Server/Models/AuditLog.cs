namespace HyveReactApp.Models
{
    public class AuditLog
    {
        public Guid Id { get; set; }

        public string TableName { get; set; }
        public Guid? EntityId { get; set; }

        public string Action { get; set; } // Add, Update, Delete, Restore, EnableDisable

        public string OldValues { get; set; } // JSON
        public string NewValues { get; set; } // JSON
        public string ChangedColumns { get; set; } // JSON array

        public string UserId { get; set; }
        public string UserName { get; set; }

        public string IpAddress { get; set; }
        public string UserAgent { get; set; }

        public DateTime CreatedAt { get; set; }
    }

}
