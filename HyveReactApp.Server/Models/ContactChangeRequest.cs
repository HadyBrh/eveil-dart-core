using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Models
{
    // One attempt by a signed-in user to change (or verify) their e-mail or phone.
    //
    // Flow: 1) prove it's you — a code to a CURRENT contact (password only when the account has
    // no contact that can receive codes; that path waits 48 h)  2) a code to the NEW value
    // 3) applied → other sessions signed out, alert with an "Undo" link to the old contacts.
    // The old value stays until step 3 succeeds. See ContactChangeController.
    public class ContactChangeRequest : Entity<ContactChangeRequest>
    {
        [Key]
        public override Guid Id { get; set; }

        public Guid UserId { get; set; }

        // Email | Phone | Verify (only confirm the current contact)
        [MaxLength(10)]
        public string Kind { get; set; }
        // How step 1 is proven: Email | Phone | Password
        [MaxLength(10)]
        public string ProofVia { get; set; }

        // Confirming → Confirmed → NewSent → Applied | Scheduled (48 h hold) → Applied
        // or Undone | Cancelled | Expired
        [MaxLength(12)]
        public string Status { get; set; }

        // Snapshot of the contact before the change (for Undo).
        [MaxLength(256)] public string OldEmail { get; set; }
        public bool OldEmailConfirmed { get; set; }
        [MaxLength(64)] public string OldPhoneWithCode { get; set; }
        [MaxLength(32)] public string OldPhoneE164 { get; set; }
        [MaxLength(32)] public string OldPhoneNumber { get; set; }
        [MaxLength(10)] public string OldPhoneCode { get; set; }
        [MaxLength(5)] public string OldCountryCode { get; set; }
        public Guid? OldCountryId { get; set; }
        public bool OldPhoneConfirmed { get; set; }

        // The requested new value.
        [MaxLength(256)] public string NewEmail { get; set; }
        [MaxLength(64)] public string NewPhoneWithCode { get; set; }
        [MaxLength(32)] public string NewPhoneE164 { get; set; }
        [MaxLength(32)] public string NewPhoneNumber { get; set; }
        [MaxLength(10)] public string NewPhoneCode { get; set; }
        [MaxLength(5)] public string NewCountryCode { get; set; }

        public DateTime ExpiresUtc { get; set; }
        // Password path: the change takes effect at this time (48 h hold).
        public DateTime? AppliesAtUtc { get; set; }
        public DateTime? AppliedUtc { get; set; }

        // Secret for the "Not you? Undo" link (sent to the old contacts).
        [MaxLength(64)] public string UndoToken { get; set; }
        public DateTime? UndoExpiresUtc { get; set; }

        public override object CloneAsObject() => new { Id, UserId, Kind, Status, DateCreated };
        public override string GetDisplay() => Kind;
        public override void SetId() => Id = Guid.NewGuid();
    }
}
