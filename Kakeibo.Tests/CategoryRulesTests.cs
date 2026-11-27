using FluentAssertions;
using Kakeibo.Infrastructure.Services;
using Xunit;

namespace Kakeibo.Tests;

public class CategoryRulesTests
{
    [Theory]
    // Groceries — exact and clipped
    [InlineData("Visa Purchase | Woolworths N", -25.50, "Groceries")]
    [InlineData("Eft-Pos | Countdown Ellerslie", -42.00, "Groceries")]
    [InlineData("Eft-Pos | Pak N Save Albany", -88.10, "Groceries")]
    // Petrol
    [InlineData("Eft-Pos | Z Energy Onehunga", -70.00, "Petrol")]
    [InlineData("Eft-Pos | Bp Connect Greenlane", -55.00, "Petrol")]
    // Eating out — including TAKEAWAY and MY KITCHEN
    [InlineData("Visa Purchase | Burgerfuel Ellerslie", -18.00, "Eating Out")]
    [InlineData("Eft-Pos | Red Sun Takeaway", -22.50, "Eating Out")]
    [InlineData("Eft-Pos | My Kitchen", -32.00, "Eating Out")]
    // Coffee & Drinks separated from Eating Out
    [InlineData("Visa Purchase | Starbucks Queen St", -6.80, "Coffee & Drinks")]
    [InlineData("Eft-Pos | Gong Cha Newmarket", -7.90, "Coffee & Drinks")]
    // Subscriptions (not Entertainment)
    [InlineData("Visa Purchase | Netflix", -14.99, "Subscription")]
    [InlineData("Visa Purchase | Spotify", -14.99, "Subscription")]
    [InlineData("Visa Purchase | Expressvpn", -9.99, "Subscription")]
    // Insurance — clipped prefixes
    [InlineData("Direct Debit | State Insura", -45.00, "Insurance")]
    [InlineData("Direct Debit | AMI Insura", -50.00, "Insurance")]
    [InlineData("Direct Debit | Tower Insura", -60.00, "Insurance")]
    // Transfer wins against Donations when "Transfer" is in the description
    [InlineData("Transfer | 06-0705-0487760-04 | SGINZ Donati", 10000.00, "Transfer")]
    // Donations (outgoing, no Transfer prefix)
    [InlineData("Payment | Soka Gakkai Internat | 996559606822 | Poli", -10000.00, "Donations")]
    // Household
    [InlineData("Eft-Pos | Bunnings Mt Wellington", -120.00, "Household")]
    [InlineData("Visa Purchase | Spotlight", -35.00, "Household")]
    // Vehicle
    [InlineData("Direct Debit | NZTA", -300.00, "Vehicle")]
    [InlineData("Eft-Pos | Vtnz Penrose", -75.00, "Vehicle")]
    // Uncategorised fallback
    [InlineData("Eft-Pos | Totally Unknown Merchant", -42.00, "Uncategorized")]
    // Positive amount with no rule hit → Income
    [InlineData("Credit | Interest", 2.34, "Income")]
    public void Categorize_returns_expected_category(string description, decimal amount, string expected)
    {
        var result = CategoryRules.Categorize(description, amount);
        result.Should().Be(expected);
    }

    [Fact]
    public void HardcodedCategories_includes_core_names()
    {
        CategoryRules.HardcodedCategories.Should().Contain(new[]
        {
            "Groceries", "Eating Out", "Coffee & Drinks", "Petrol", "Insurance",
            "Transport", "Travel", "Vehicle", "Household", "Subscription",
            "Entertainment", "Fitness", "Donations", "Bank Fees",
            CategoryRules.Income, CategoryRules.Transfer,
        });
    }
}
