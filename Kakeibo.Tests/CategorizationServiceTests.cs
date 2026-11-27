using FluentAssertions;
using Kakeibo.Infrastructure.Models;
using Kakeibo.Infrastructure.Services;
using Xunit;

namespace Kakeibo.Tests;

public class CategorizationServiceTests
{
    [Fact]
    public async Task User_rule_takes_priority_over_hardcoded_fallback()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        db.CategoryRules.Add(new CategoryRule
        {
            UserId = "u1",
            Pattern = "Netflix",
            Category = "Entertainment", // user disagrees with hardcoded Subscription
        });
        await db.SaveChangesAsync();

        var svc = new CategorizationService(db);
        var categorize = await svc.BuildCategorizerAsync("u1");

        categorize("Visa Purchase | Netflix", -14.99m).Should().Be("Entertainment");
    }

    [Fact]
    public async Task User_rules_are_per_user()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        db.CategoryRules.Add(new CategoryRule
        {
            UserId = "alice",
            Pattern = "Blossom Court",
            Category = "Eating Out",
        });
        await db.SaveChangesAsync();

        var svc = new CategorizationService(db);
        var aliceCategorize = await svc.BuildCategorizerAsync("alice");
        var bobCategorize = await svc.BuildCategorizerAsync("bob");

        aliceCategorize("Eft-Pos | Blossom Court", -42m).Should().Be("Eating Out");
        bobCategorize("Eft-Pos | Blossom Court", -42m).Should().Be("Uncategorized");
    }

    [Fact]
    public async Task User_rules_evaluated_in_insertion_order_first_match_wins()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        db.CategoryRules.Add(new CategoryRule { UserId = "u1", Pattern = "SGINZ", Category = "Donations" });
        db.CategoryRules.Add(new CategoryRule { UserId = "u1", Pattern = "SGINZ Focus", Category = "Subscription" });
        await db.SaveChangesAsync();

        var svc = new CategorizationService(db);
        var categorize = await svc.BuildCategorizerAsync("u1");

        // The broader "SGINZ" rule was saved first, so it wins — intentional
        // behaviour documented by this test. Reorder in the DB to change.
        categorize("Automatic Payment | SGINZ Focus", -16m).Should().Be("Donations");
    }

    [Fact]
    public async Task Falls_back_to_hardcoded_when_no_user_rule_matches()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        var svc = new CategorizationService(db);
        var categorize = await svc.BuildCategorizerAsync("u1");

        categorize("Eft-Pos | Countdown Ellerslie", -42m).Should().Be("Groceries");
    }

    [Fact]
    public async Task Null_or_empty_description_still_uses_amount_sign()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        var svc = new CategorizationService(db);
        var categorize = await svc.BuildCategorizerAsync("u1");

        categorize(null, 100m).Should().Be("Income");
        categorize("", -42m).Should().Be("Uncategorized");
    }
}
