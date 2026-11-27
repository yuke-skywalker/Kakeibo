using Kakeibo.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Kakeibo.Tests.Integration;

/// <summary>
/// Boots the API in-process against a per-test-run in-memory EF Core
/// database so integration tests don't need Docker or a real Postgres.
/// </summary>
public class KakeiboWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _dbName = Guid.NewGuid().ToString();

    public KakeiboWebApplicationFactory()
    {
        // Env vars are read into builder.Configuration during the top-level
        // Program.cs setup, before ConfigureAppConfiguration runs — they
        // need to be in place before CreateClient() triggers host build.
        Environment.SetEnvironmentVariable("Jwt__Issuer", "kakeibo-tests");
        Environment.SetEnvironmentVariable("Jwt__Audience", "kakeibo-tests");
        Environment.SetEnvironmentVariable("Jwt__Key", "integration-tests-only-signing-key-sufficient-length-32+bytes");
        Environment.SetEnvironmentVariable("Cors__AllowedOrigins", "http://localhost:5173");
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", "InMemory");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureServices(services =>
        {
            // Strip every EF Core registration so Npgsql's internal service
            // provider doesn't collide with the in-memory one we install below.
            var toRemove = services.Where(s =>
                (s.ServiceType.FullName?.StartsWith("Microsoft.EntityFrameworkCore") ?? false) ||
                s.ServiceType == typeof(DbContextOptions<AppDbContext>) ||
                s.ServiceType == typeof(AppDbContext)).ToList();
            foreach (var d in toRemove) services.Remove(d);

            services.AddDbContext<AppDbContext>(options =>
            {
                options.UseInMemoryDatabase(_dbName);
                options.ConfigureWarnings(w => w.Ignore(
                    Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning));
            });
        });
    }
}
