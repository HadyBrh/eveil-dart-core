using HyveReactApp.Models;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // Someone who typed their e-mail in the footer's "Join our journey" box.
    // The admin sees the list on Dashboard → Store → Newsletter.
    [Index(nameof(Email), IsUnique = true)]
    public class NewsletterSubscriber : Entity<NewsletterSubscriber>
    {
        [Key]
        public override Guid Id { get; set; }

        [MaxLength(256)]
        public string Email { get; set; }          // always stored lower-case

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => Email;

        public override void SetId() => throw new NotImplementedException();

        public override void Update(NewsletterSubscriber item)
        {
            Email = item.Email;
            DateUpdated = DateTime.UtcNow;
        }
    }
}
