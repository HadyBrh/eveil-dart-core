using System.Text;
using System.Text.RegularExpressions;

namespace HyveReactApp.Utilities
{
    // Image uploads (logo, sliders): only real image types, limited size, and a server-chosen
    // file name — the user's name is never used (no "../" tricks, no .html/.js served from our
    // domain). SVG is allowed (logos) but refused when it contains script.
    public static class UploadSafety
    {
        public const long MaxBytes = 10 * 1024 * 1024;
        private static readonly HashSet<string> Allowed = new(StringComparer.OrdinalIgnoreCase) { ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg" };
        private static readonly Regex SvgScript = new(@"<\s*script|\son\w+\s*=|javascript:|<\s*foreignObject|<\s*iframe", RegexOptions.IgnoreCase | RegexOptions.Compiled);

        // Returns the safe file name to save as ("{guid}.png"), or throws a friendly error.
        public static string ImageFileName(IFormFile file)
        {
            if (file == null || file.Length == 0) throw new InvalidOperationException("The file is empty.");
            if (file.Length > MaxBytes) throw new InvalidOperationException("The image is too large (10 MB at most).");
            var ext = Path.GetExtension(Path.GetFileName(file.FileName ?? "")).ToLowerInvariant();
            if (!Allowed.Contains(ext)) throw new InvalidOperationException("Only images can be uploaded (PNG, JPG, WEBP, GIF or SVG).");
            if (ext == ".svg")
            {
                using var reader = new StreamReader(file.OpenReadStream(), Encoding.UTF8);
                if (SvgScript.IsMatch(reader.ReadToEnd())) throw new InvalidOperationException("This SVG contains scripts and cannot be uploaded.");
            }
            return $"{Guid.NewGuid():N}{(ext == ".jpeg" ? ".jpg" : ext)}";
        }
    }
}
