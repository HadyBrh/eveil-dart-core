using HyveReactApp.Models;
using System.ComponentModel.DataAnnotations;

namespace HyveReactApp.Modules
{
    // The words and pictures on the shop's home page, "Our story" page and footer.
    // There is only ONE row: the admin edits it on Dashboard → Store → Homepage.
    // Until the admin saves for the first time, the shop shows Defaults() below.
    public class SiteContent : Entity<SiteContent>
    {
        [Key]
        public override Guid Id { get; set; }

        // ---- Big picture at the top of the home page
        [MaxLength(120)] public string HeroTitle { get; set; }
        [MaxLength(300)] public string HeroSubtitle { get; set; }
        [MaxLength(40)] public string HeroButtonText { get; set; }
        [MaxLength(500)] public string HeroImageUrl { get; set; }

        // ---- Product row
        [MaxLength(80)] public string FeaturedTitle { get; set; }

        // ---- "Our philosophy" block (picture on one side, text on the other)
        [MaxLength(60)] public string StoryEyebrow { get; set; }
        [MaxLength(120)] public string StoryTitle { get; set; }
        [MaxLength(1000)] public string StoryText { get; set; }
        [MaxLength(40)] public string StoryButtonText { get; set; }
        [MaxLength(500)] public string StoryImageUrl { get; set; }

        // ---- /about page
        [MaxLength(120)] public string AboutTitle { get; set; }
        [MaxLength(6000)] public string AboutText { get; set; }        // blank line = new paragraph
        [MaxLength(500)] public string AboutImageUrl { get; set; }

        // ---- Footer
        [MaxLength(200)] public string FooterTagline { get; set; }
        [MaxLength(80)] public string NewsletterTitle { get; set; }
        [MaxLength(300)] public string NewsletterText { get; set; }

        // ---- The same texts in Arabic, for the Arabic shop. Empty = the English text is shown.
        [MaxLength(120)] public string HeroTitleAr { get; set; }
        [MaxLength(300)] public string HeroSubtitleAr { get; set; }
        [MaxLength(40)] public string HeroButtonTextAr { get; set; }
        [MaxLength(80)] public string FeaturedTitleAr { get; set; }
        [MaxLength(60)] public string StoryEyebrowAr { get; set; }
        [MaxLength(120)] public string StoryTitleAr { get; set; }
        [MaxLength(1000)] public string StoryTextAr { get; set; }
        [MaxLength(40)] public string StoryButtonTextAr { get; set; }
        [MaxLength(120)] public string AboutTitleAr { get; set; }
        [MaxLength(6000)] public string AboutTextAr { get; set; }
        [MaxLength(200)] public string FooterTaglineAr { get; set; }
        [MaxLength(80)] public string NewsletterTitleAr { get; set; }
        [MaxLength(300)] public string NewsletterTextAr { get; set; }

        // ---- Arabic version switch. true = the shop is English only (the "ع" button is hidden).
        public bool HideArabic { get; set; }

        // Every text (English names) and its longest length — used by the controller's checks.
        public static readonly (string Name, int Max)[] TextFields =
        {
            ("HeroTitle", 120),
            ("HeroSubtitle", 300),
            ("HeroButtonText", 40),
            ("FeaturedTitle", 80),
            ("StoryEyebrow", 60),
            ("StoryTitle", 120),
            ("StoryText", 1000),
            ("StoryButtonText", 40),
            ("AboutTitle", 120),
            ("AboutText", 6000),
            ("FooterTagline", 200),
            ("NewsletterTitle", 80),
            ("NewsletterText", 300),
        };

        public static SiteContent Defaults() => new()
        {
            HeroTitle = "Wood, shaped by hand.",
            HeroSubtitle = "Unique, artistic pieces — carved, sanded and finished one at a time in Lebanon.",
            HeroButtonText = "Shop the collection",
            FeaturedTitle = "Featured pieces",
            StoryEyebrow = "Our philosophy",
            StoryTitle = "Made with intention.",
            StoryText = "Every piece starts as a block of wood and a little patience. We let the grain lead the shape, so no two pieces are ever quite the same — small differences are part of the character, not a flaw.",
            StoryButtonText = "Our story",
            AboutTitle = "Our story",
            AboutText = "Eveil d'Art began with a simple idea: everyday objects can be beautiful, and the best ones are made by hand.\n\nEach piece is carved, sanded and finished in our small workshop in Lebanon. We work in small batches, choosing every block of wood for its grain and colour.\n\nCustom requests are always welcome — message us on WhatsApp and tell us what you have in mind.",
            FooterTagline = "Unique. Artistic. Made with love.",
            NewsletterTitle = "Join our journey",
            NewsletterText = "New pieces and workshop stories, a few times a year.",
        };

        public override object CloneAsObject() => throw new NotImplementedException();

        public override string GetDisplay() => "Homepage";

        public override void SetId() => throw new NotImplementedException();

        public override void Update(SiteContent item)
        {
            HeroTitle = item.HeroTitle;
            HeroSubtitle = item.HeroSubtitle;
            HeroButtonText = item.HeroButtonText;
            HeroImageUrl = item.HeroImageUrl;
            FeaturedTitle = item.FeaturedTitle;
            StoryEyebrow = item.StoryEyebrow;
            StoryTitle = item.StoryTitle;
            StoryText = item.StoryText;
            StoryButtonText = item.StoryButtonText;
            StoryImageUrl = item.StoryImageUrl;
            AboutTitle = item.AboutTitle;
            AboutText = item.AboutText;
            AboutImageUrl = item.AboutImageUrl;
            FooterTagline = item.FooterTagline;
            NewsletterTitle = item.NewsletterTitle;
            NewsletterText = item.NewsletterText;
            HeroTitleAr = item.HeroTitleAr;
            HeroSubtitleAr = item.HeroSubtitleAr;
            HeroButtonTextAr = item.HeroButtonTextAr;
            FeaturedTitleAr = item.FeaturedTitleAr;
            StoryEyebrowAr = item.StoryEyebrowAr;
            StoryTitleAr = item.StoryTitleAr;
            StoryTextAr = item.StoryTextAr;
            StoryButtonTextAr = item.StoryButtonTextAr;
            AboutTitleAr = item.AboutTitleAr;
            AboutTextAr = item.AboutTextAr;
            FooterTaglineAr = item.FooterTaglineAr;
            NewsletterTitleAr = item.NewsletterTitleAr;
            NewsletterTextAr = item.NewsletterTextAr;
            HideArabic = item.HideArabic;
            DateUpdated = DateTime.UtcNow;
        }

        // What the shop receives (only the text and pictures, none of the bookkeeping columns).
        public object ToPublic() => new
        {
            HeroTitle, HeroSubtitle, HeroButtonText, HeroImageUrl,
            FeaturedTitle,
            StoryEyebrow, StoryTitle, StoryText, StoryButtonText, StoryImageUrl,
            AboutTitle, AboutText, AboutImageUrl,
            FooterTagline, NewsletterTitle, NewsletterText,
            HeroTitleAr, HeroSubtitleAr, HeroButtonTextAr, FeaturedTitleAr, StoryEyebrowAr, StoryTitleAr, StoryTextAr, StoryButtonTextAr, AboutTitleAr, AboutTextAr, FooterTaglineAr, NewsletterTitleAr, NewsletterTextAr,
            HideArabic,
        };
    }
}
