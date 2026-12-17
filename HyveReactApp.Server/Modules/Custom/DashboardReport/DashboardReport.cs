using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // A scheduled e-mail of the admin dashboard, sent by DashboardReportService:
    //   daily   → yesterday
    //   weekly  → the 7 days before the send day
    //   monthly → the previous calendar month
    // Times are kept in the owner's IANA time zone so "08:00 every Monday" stays 08:00
    // across daylight-saving changes. Enabled = !IsDisabled.
    public class DashboardReport : Entity<DashboardReport>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(120)]
        public string Name { get; set; }

        public Guid OwnerUserId { get; set; }
        [MaxLength(200)]
        public string OwnerName { get; set; }

        // daily | weekly | monthly
        [MaxLength(20)]
        public string Frequency { get; set; }
        // Weekly: 0 = Sunday … 6 = Saturday.
        public int DayOfWeek { get; set; }
        // Monthly: 1-28 (so every month has the day).
        public int DayOfMonth { get; set; }
        // Minutes after local midnight.
        public int SendAtMinutes { get; set; }
        // IANA zone, e.g. "Asia/Beirut".
        [MaxLength(64)]
        public string TimeZoneId { get; set; }
        // Language of the e-mail and workbook: en | ar.
        [MaxLength(8)]
        public string Language { get; set; }

        // Comma-separated e-mail addresses (at most DashboardReportService.MaxRecipients).
        [MaxLength(2000)]
        public string Recipients { get; set; }
        public bool AttachExcel { get; set; }

        public DateTime? NextRunUtc { get; set; }
        public DateTime? LastSentUtc { get; set; }
        public bool? LastOk { get; set; }
        [MaxLength(300)]
        public string LastStatus { get; set; }

        public override object CloneAsObject() => new
        {
            Id, Name, OwnerUserId, OwnerName, Frequency, DayOfWeek, DayOfMonth, SendAtMinutes, TimeZoneId, Language,
            Recipients, AttachExcel, IsEnabled = !IsDisabled, NextRunUtc, LastSentUtc, LastOk, LastStatus, DateCreated, DateUpdated,
        };

        public override string GetDisplay() => Name;
        public override void SetId() => Id = Guid.NewGuid();
    }
}
