using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using ClosedXML.Excel;
using FluentAssertions;
using Xunit;

namespace Kakeibo.Tests.Integration;

public class ExpensesIntegrationTests : IClassFixture<KakeiboWebApplicationFactory>
{
    private readonly KakeiboWebApplicationFactory _factory;
    public ExpensesIntegrationTests(KakeiboWebApplicationFactory factory) => _factory = factory;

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
    public async Task Ping_is_public_and_returns_ok()
    {
        var client = _factory.CreateClient();
        var res = await client.GetAsync("/api/expenses/ping");
        res.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Empty_expenses_list_for_new_user()
    {
        var client = await AuthedClient("empty@example.com");
        var list = await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses");
        list.Should().BeEmpty();
    }

    [Fact]
    public async Task Import_xlsx_round_trips_to_expenses_list()
    {
        var client = await AuthedClient("import@example.com");

        using var xlsx = BuildAnzFixture();
        using var form = new MultipartFormDataContent
        {
            { new StreamContent(xlsx) { Headers = { ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") } }, "file", "statement.xlsx" },
        };

        var import = await client.PostAsync("/api/expenses/import", form);
        import.StatusCode.Should().Be(HttpStatusCode.OK);
        var result = await import.Content.ReadFromJsonAsync<ImportResult>();
        result!.Imported.Should().Be(3);

        var list = await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses");
        list!.Should().HaveCount(3);
        list.Should().Contain(e => e.Category == "Groceries");
    }

    [Fact]
    public async Task Update_expense_marks_it_manually_categorised()
    {
        var client = await AuthedClient("update@example.com");

        using (var xlsx = BuildAnzFixture())
        using (var form = new MultipartFormDataContent
        {
            { new StreamContent(xlsx), "file", "statement.xlsx" },
        })
        {
            (await client.PostAsync("/api/expenses/import", form)).EnsureSuccessStatusCode();
        }

        var list = (await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses"))!;
        var target = list.First();

        var update = await client.PutAsJsonAsync($"/api/expenses/{target.Id}", new
        {
            category = "Custom",
            note = "testing",
        });
        update.StatusCode.Should().Be(HttpStatusCode.OK);

        var updated = (await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses"))!.Single(e => e.Id == target.Id);
        updated.Category.Should().Be("Custom");
        updated.Note.Should().Be("testing");
        updated.IsManuallyCategorised.Should().BeTrue();
    }

    [Fact]
    public async Task Bulk_categorize_marks_rows_as_manual()
    {
        var client = await AuthedClient("bulk@example.com");

        using (var xlsx = BuildAnzFixture())
        using (var form = new MultipartFormDataContent
        {
            { new StreamContent(xlsx), "file", "statement.xlsx" },
        })
        {
            (await client.PostAsync("/api/expenses/import", form)).EnsureSuccessStatusCode();
        }

        var list = (await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses"))!;
        var ids = list.Select(e => e.Id).ToArray();

        var bulk = await client.PostAsJsonAsync("/api/expenses/bulk-categorize", new
        {
            ids,
            category = "SGI Events",
        });
        bulk.StatusCode.Should().Be(HttpStatusCode.OK);

        var after = (await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses"))!;
        after.Should().OnlyContain(e => e.Category == "SGI Events" && e.IsManuallyCategorised);
    }

    [Fact]
    public async Task Recategorize_skips_manually_categorised_rows()
    {
        var client = await AuthedClient("recat@example.com");

        using (var xlsx = BuildAnzFixture())
        using (var form = new MultipartFormDataContent
        {
            { new StreamContent(xlsx), "file", "statement.xlsx" },
        })
        {
            (await client.PostAsync("/api/expenses/import", form)).EnsureSuccessStatusCode();
        }

        var list = (await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses"))!;
        var countdownRow = list.Single(e => e.Details == "Countdown Ellerslie");

        // Manually force Countdown → Entertainment.
        await client.PutAsJsonAsync($"/api/expenses/{countdownRow.Id}", new { category = "Entertainment" });

        // Re-categorise all. The manual one should stay Entertainment,
        // the others should still hit their hardcoded categories.
        var rec = await client.PostAsync("/api/expenses/recategorize", null);
        rec.StatusCode.Should().Be(HttpStatusCode.OK);

        var after = (await client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses"))!;
        after.Single(e => e.Id == countdownRow.Id).Category.Should().Be("Entertainment");
    }

    private static MemoryStream BuildAnzFixture()
    {
        var ms = new MemoryStream();
        using var wb = new XLWorkbook();
        var ws = wb.AddWorksheet("Transactions");

        var headers = new[]
        {
            "Transaction Date", "Processed Date", "Type", "Details", "Particulars",
            "Code", "Reference", "Amount", "Balance",
        };
        for (int i = 0; i < headers.Length; i++)
            ws.Cell(1, i + 1).Value = headers[i];

        var rows = new (string Date, string Type, string Details, decimal Amount)[]
        {
            ("2026-11-20", "Eft-Pos", "Blossom Court", -21m),
            ("2026-11-19", "Eft-Pos", "Countdown Ellerslie", -42m),
            ("2026-11-18", "Eft-Pos", "Z Energy Onehunga", -70m),
        };

        int r = 2;
        foreach (var row in rows)
        {
            ws.Cell(r, 1).Value = DateTime.Parse(row.Date);
            ws.Cell(r, 2).Value = DateTime.Parse(row.Date);
            ws.Cell(r, 3).Value = row.Type;
            ws.Cell(r, 4).Value = row.Details;
            ws.Cell(r, 8).Value = row.Amount;
            r++;
        }

        wb.SaveAs(ms);
        ms.Position = 0;
        return ms;
    }

    private record AuthResponse(string AccessToken, DateTime ExpiresAt);
    private record ImportResult(int Imported, int Skipped);
    private record ExpenseResponse(int Id, string Category, decimal Amount, DateTime Date,
        string? Description, string? TransactionType, string? Details, string? Particulars,
        string? Code, string? Reference, string? Note, bool IsManuallyCategorised, bool IsExcludedFromReports);
}
