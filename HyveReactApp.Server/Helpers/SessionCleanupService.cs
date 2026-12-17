using HyveReactApp.Models;

namespace HyveReactApp.Helpers
{
    // Removes old sign-in sessions and used refresh tokens (Sessions.CleanupAsync) every 6 hours.
    public class SessionCleanupService : BackgroundService
    {
        private readonly IServiceProvider _sp;
        private readonly ILogger<SessionCleanupService> _log;

        public SessionCleanupService(IServiceProvider sp, ILogger<SessionCleanupService> log)
        {
            _sp = sp;
            _log = log;
        }

        protected override async Task ExecuteAsync(CancellationToken stop)
        {
            try { await Task.Delay(TimeSpan.FromMinutes(2), stop); } catch { return; }
            while (!stop.IsCancellationRequested)
            {
                try
                {
                    using var scope = _sp.CreateScope();
                    var n = await Sessions.CleanupAsync(scope.ServiceProvider.GetRequiredService<AppDbContext>());
                    if (n > 0) _log.LogInformation("Session cleanup removed {Count} old rows", n);
                }
                catch (Exception ex) { _log.LogWarning(ex, "Session cleanup failed"); }
                try { await Task.Delay(TimeSpan.FromHours(6), stop); } catch { return; }
            }
        }
    }
}
