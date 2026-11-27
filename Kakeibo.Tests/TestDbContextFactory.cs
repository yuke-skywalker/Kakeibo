using Kakeibo.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Kakeibo.Tests;

/// <summary>
/// Spins up an in-memory EF Core SQLite database for unit tests that need
/// an <see cref="AppDbContext"/> without touching a real Postgres.
/// </summary>
public static class TestDbContextFactory
{
    public static AppDbContext CreateInMemory()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            // Suppress the transactions-not-supported warning that the
            // in-memory provider emits for Identity's save paths.
            .ConfigureWarnings(w => w.Ignore(
                Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        return new AppDbContext(options);
    }
}
