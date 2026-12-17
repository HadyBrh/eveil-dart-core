using HyveReactApp.Models;
using HyveReactApp.Utilities;
using Microsoft.EntityFrameworkCore;

namespace HyveReactApp.Modules
{
    /*
      Looks after the uploaded pictures (wwwroot/uploads/...). Once a day, and a minute after start-up:

      Deletes pictures nobody uses. A photo is saved the moment the admin picks it in a form —
         before "Save". If the form is cancelled, or a photo is removed, the file stays behind.
         Files are removed when:
           • nothing points to them (deleted products / reviews still count — they can come back), and
           • they are older than 24 hours (so a form someone is still filling in is never touched).
    */
    public class UploadCleanupService : BackgroundService
    {
        private static readonly TimeSpan Every = TimeSpan.FromHours(24);
        private static readonly TimeSpan MinAge = TimeSpan.FromHours(24);

        private readonly IServiceScopeFactory _scopes;
        private readonly IWebHostEnvironment _env;
        private readonly ILogger<UploadCleanupService> _log;

        public UploadCleanupService(IServiceScopeFactory scopes, IWebHostEnvironment env, ILogger<UploadCleanupService> log)
        {
            _scopes = scopes;
            _env = env;
            _log = log;
        }

        protected override async Task ExecuteAsync(CancellationToken stop)
        {
            try
            {
                await Task.Delay(TimeSpan.FromMinutes(1), stop);       // let the app finish starting first
                while (!stop.IsCancellationRequested)
                {
                    // (Converting old photos in bulk was removed: rewriting many files at once looks
                    //  like ransomware to antivirus software, which then deleted the new copies.
                    //  New uploads are still converted one at a time by ImageOptimizer.)
                    try { await CleanOnceAsync(stop); }
                    catch (Exception ex) { _log.LogWarning(ex, "Photo clean-up failed"); }
                    await Task.Delay(Every, stop);
                }
            }
            catch (OperationCanceledException) { /* shutting down */ }
        }

        private string WebRoot => _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");

        private async Task CleanOnceAsync(CancellationToken stop)
        {
            using var scope = _scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var site = await db.SiteContents.IgnoreQueryFilters().ToListAsync(stop);
            var folders = new Dictionary<string, IEnumerable<string>>
            {
                ["products"] = await db.ProductImages.IgnoreQueryFilters().Select(i => i.Url).ToListAsync(stop),
                ["site"] = site.SelectMany(c => new[] { c.HeroImageUrl, c.StoryImageUrl, c.AboutImageUrl }),
                ["instagram"] = await db.InstagramPosts.IgnoreQueryFilters().Select(p => p.ImageUrl).ToListAsync(stop),
                ["reviews"] = await db.ProductReviews.IgnoreQueryFilters().Select(r => r.PhotoUrl).ToListAsync(stop),
            };

            int removed = 0;
            foreach (var (sub, urls) in folders)
            {
                var folder = Path.Combine(WebRoot, "uploads", sub);
                if (!Directory.Exists(folder)) continue;

                var names = urls.Where(u => !string.IsNullOrEmpty(u)).Select(Path.GetFileName).ToList();

                // Safety net: if a picture the site uses is missing from disk, something is wrong
                // (antivirus, a half-copied folder…). Delete nothing here until it's sorted out.
                var missing = names.Where(n => !File.Exists(Path.Combine(folder, n))).ToList();
                if (missing.Count > 0)
                {
                    _log.LogWarning("Photo clean-up skipped for uploads/{Folder}: {Count} picture(s) in use are missing, e.g. {Name}",
                        sub, missing.Count, missing[0]);
                    continue;
                }

                // A photo is "in use" by its id: "ab12…" covers ab12….webp, ab12…-sm.webp and an
                // older ab12….jpg of the same picture.
                var used = names.Select(PhotoId).ToHashSet(StringComparer.OrdinalIgnoreCase);

                foreach (var file in Directory.EnumerateFiles(folder))
                {
                    if (Path.GetFileName(file).StartsWith('.')) continue;          // .gitkeep etc.
                    if (used.Contains(PhotoId(Path.GetFileName(file)))) continue;
                    if (DateTime.UtcNow - File.GetLastWriteTimeUtc(file) < MinAge) continue;
                    try { File.Delete(file); removed++; }
                    catch (IOException) { /* in use right now — next time */ }
                }
            }
            if (removed > 0) _log.LogInformation("Photo clean-up: removed {Count} unused picture(s)", removed);
        }

        // "ab12-sm.webp" / "ab12.webp" / "ab12.jpg" → "ab12"
        private static string PhotoId(string fileName)
        {
            var id = Path.GetFileNameWithoutExtension(fileName);
            return id.EndsWith("-sm", StringComparison.OrdinalIgnoreCase) ? id[..^3] : id;
        }
    }
}
