using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using FluentAssertions;
using Xunit;

namespace Kakeibo.Tests.Integration;

public class CategoriesIntegrationTests : IClassFixture<KakeiboWebApplicationFactory>
{
    private readonly KakeiboWebApplicationFactory _factory;
    public CategoriesIntegrationTests(KakeiboWebApplicationFactory factory) => _factory = factory;

    private async Task<HttpClient> AuthedClient(string email)
    {
        var client = _factory.CreateClient();
        var res = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email, password = "password123",
            firstName = "Test", lastName = "User",
        });
        res.EnsureSuccessStatusCode();
        var body = await res.Content.ReadFromJsonAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body!.AccessToken);
        return client;
    }

    [Fact]
    public async Task Names_endpoint_returns_hardcoded_categories()
    {
        var client = await AuthedClient("cat-names@example.com");
        var names = await client.GetFromJsonAsync<List<string>>("/api/categories");
        names.Should().Contain(new[] { "Groceries", "Eating Out", "Petrol", "Subscription" });
    }

    [Fact]
    public async Task Hide_category_from_reports_toggles_flag()
    {
        var client = await AuthedClient("cat-hide@example.com");

        var update = await client.PutAsJsonAsync("/api/categories/Transfer", new { isExcludedFromReports = true });
        update.StatusCode.Should().Be(HttpStatusCode.OK);

        var stats = await client.GetFromJsonAsync<List<CategoryInfo>>("/api/categories/stats");
        stats!.Single(c => c.Name == "Transfer").IsExcludedFromReports.Should().BeTrue();
    }

    [Fact]
    public async Task Set_monthly_budget_persists_and_appears_in_stats()
    {
        var client = await AuthedClient("cat-budget@example.com");

        var update = await client.PutAsJsonAsync("/api/categories/Groceries", new { monthlyBudget = 600 });
        update.StatusCode.Should().Be(HttpStatusCode.OK);

        var stats = await client.GetFromJsonAsync<List<CategoryInfo>>("/api/categories/stats");
        stats!.Single(c => c.Name == "Groceries").MonthlyBudget.Should().Be(600);
    }

    [Fact]
    public async Task Create_group_and_assign_members()
    {
        var client = await AuthedClient("cat-group@example.com");

        var create = await client.PostAsJsonAsync("/api/category-groups", new
        {
            name = "Food",
            monthlyBudget = 800m,
        });
        create.StatusCode.Should().Be(HttpStatusCode.OK);
        var group = await create.Content.ReadFromJsonAsync<GroupResponse>();

        var members = await client.PutAsJsonAsync($"/api/category-groups/{group!.Id}/members", new
        {
            memberNames = new[] { "Groceries", "Eating Out" },
        });
        members.StatusCode.Should().Be(HttpStatusCode.OK);

        var list = await client.GetFromJsonAsync<List<GroupResponse>>("/api/category-groups");
        list!.Single().Members.Should().BeEquivalentTo(new[] { "Eating Out", "Groceries" });
    }

    [Fact]
    public async Task Delete_group_removes_it()
    {
        var client = await AuthedClient("cat-group-del@example.com");
        var create = await client.PostAsJsonAsync("/api/category-groups", new { name = "Fun" });
        var group = await create.Content.ReadFromJsonAsync<GroupResponse>();

        var del = await client.DeleteAsync($"/api/category-groups/{group!.Id}");
        del.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var list = await client.GetFromJsonAsync<List<GroupResponse>>("/api/category-groups");
        list.Should().BeEmpty();
    }

    private record AuthResponse(string AccessToken, DateTime ExpiresAt);
    private record CategoryInfo(string Name, int ExpenseCount, decimal TotalSpent, decimal SpentThisMonth,
        bool IsExcludedFromReports, decimal? MonthlyBudget, int? CategoryGroupId, string? CategoryGroupName,
        bool HasRule, bool IsHardcoded);
    private record GroupResponse(int Id, string Name, decimal? MonthlyBudget, List<string> Members);
}
