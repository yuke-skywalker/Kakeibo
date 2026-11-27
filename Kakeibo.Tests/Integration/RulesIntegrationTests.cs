using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using FluentAssertions;
using Xunit;

namespace Kakeibo.Tests.Integration;

public class RulesIntegrationTests : IClassFixture<KakeiboWebApplicationFactory>
{
    private readonly KakeiboWebApplicationFactory _factory;
    public RulesIntegrationTests(KakeiboWebApplicationFactory factory) => _factory = factory;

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
    public async Task Create_rule_then_list_returns_it()
    {
        var client = await AuthedClient("rules-create@example.com");

        var create = await client.PostAsJsonAsync("/api/rules", new
        {
            pattern = "Blossom Court",
            category = "Eating Out",
            applyToExisting = false,
        });
        create.StatusCode.Should().Be(HttpStatusCode.OK);

        var list = await client.GetFromJsonAsync<List<RuleResponse>>("/api/rules");
        list.Should().ContainSingle(r => r.Pattern == "Blossom Court" && r.Category == "Eating Out");
    }

    [Fact]
    public async Task Update_rule_changes_category()
    {
        var client = await AuthedClient("rules-update@example.com");

        var create = await client.PostAsJsonAsync("/api/rules", new
        {
            pattern = "Foo",
            category = "Shopping",
            applyToExisting = false,
        });
        var created = await create.Content.ReadFromJsonAsync<RuleResponse>();

        var update = await client.PutAsJsonAsync($"/api/rules/{created!.Id}", new
        {
            pattern = "Foo",
            category = "Entertainment",
        });
        update.StatusCode.Should().Be(HttpStatusCode.OK);

        var list = await client.GetFromJsonAsync<List<RuleResponse>>("/api/rules");
        list!.Single().Category.Should().Be("Entertainment");
    }

    [Fact]
    public async Task Delete_rule_removes_it()
    {
        var client = await AuthedClient("rules-delete@example.com");

        var create = await client.PostAsJsonAsync("/api/rules", new
        {
            pattern = "Bar",
            category = "Shopping",
            applyToExisting = false,
        });
        var created = await create.Content.ReadFromJsonAsync<RuleResponse>();

        var del = await client.DeleteAsync($"/api/rules/{created!.Id}");
        del.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var list = await client.GetFromJsonAsync<List<RuleResponse>>("/api/rules");
        list.Should().BeEmpty();
    }

    [Fact]
    public async Task Rules_are_scoped_to_the_current_user()
    {
        var alice = await AuthedClient("alice-scope@example.com");
        var bob = await AuthedClient("bob-scope@example.com");

        await alice.PostAsJsonAsync("/api/rules", new { pattern = "AliceOnly", category = "X", applyToExisting = false });

        var aliceList = await alice.GetFromJsonAsync<List<RuleResponse>>("/api/rules");
        var bobList = await bob.GetFromJsonAsync<List<RuleResponse>>("/api/rules");

        aliceList.Should().ContainSingle(r => r.Pattern == "AliceOnly");
        bobList.Should().BeEmpty();
    }

    [Fact]
    public async Task Export_returns_bundle_and_import_restores_rules()
    {
        var alice = await AuthedClient("export@example.com");
        await alice.PostAsJsonAsync("/api/rules", new { pattern = "AA", category = "X", applyToExisting = false });
        await alice.PostAsJsonAsync("/api/rules", new { pattern = "BB", category = "Y", applyToExisting = false });

        var bundle = await alice.GetFromJsonAsync<RuleBundle>("/api/rules/export");
        bundle!.Rules.Should().HaveCount(2);

        var bob = await AuthedClient("import@example.com");
        var import = await bob.PostAsJsonAsync("/api/rules/import", new
        {
            rules = bundle.Rules,
            applyToExisting = false,
        });
        import.StatusCode.Should().Be(HttpStatusCode.OK);
        var result = await import.Content.ReadFromJsonAsync<ImportResult>();
        result!.Imported.Should().Be(2);

        var bobList = await bob.GetFromJsonAsync<List<RuleResponse>>("/api/rules");
        bobList!.Select(r => r.Pattern).Should().BeEquivalentTo(new[] { "AA", "BB" });
    }

    private record AuthResponse(string AccessToken, DateTime ExpiresAt);
    private record RuleResponse(int Id, string Pattern, string Category, DateTime CreatedAt);
    private record RuleBundle(string Version, DateTime ExportedAt, List<RuleItem> Rules);
    private record RuleItem(string Pattern, string Category);
    private record ImportResult(int Imported, int Skipped, int Applied);
}
