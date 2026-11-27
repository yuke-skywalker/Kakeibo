using ClosedXML.Excel;
using FluentAssertions;
using Kakeibo.Infrastructure.Services;
using Xunit;

namespace Kakeibo.Tests;

public class AnzStatementImporterTests
{
    [Fact]
    public async Task Imports_rows_and_categorises_via_hardcoded_rules()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        var importer = new AnzStatementImporter(db, new CategorizationService(db));

        using var stream = BuildAnzFixture(new[]
        {
            new Row("2026-11-20", "Eft-Pos", "Blossom Court", "", "", "", -21.00m),
            new Row("2026-11-19", "Visa Purchase", "4835-****-****-4824 Df", "", "Grabone", "", -35.00m),
            new Row("2026-11-18", "Payment", "Soka Gakkai Internat", "", "", "Poli", -10000.00m),
            new Row("2026-11-17", "Eft-Pos", "Countdown Ellerslie", "", "", "", -42.00m),
        });

        var result = await importer.ImportXlsxAsync(stream, "u1");

        result.Imported.Should().Be(4);
        result.Skipped.Should().Be(0);

        db.Expenses.Should().HaveCount(4);
        db.Expenses.Single(e => e.Details == "Countdown Ellerslie").Category.Should().Be("Groceries");
        db.Expenses.Single(e => e.Details == "Soka Gakkai Internat").Category.Should().Be("Donations");
    }

    [Fact]
    public async Task Re_importing_same_file_is_idempotent()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        var importer = new AnzStatementImporter(db, new CategorizationService(db));

        var rows = new[]
        {
            new Row("2026-11-20", "Eft-Pos", "Blossom Court", "", "", "", -21.00m),
            new Row("2026-11-19", "Eft-Pos", "Countdown", "", "", "", -42.50m),
        };

        using (var first = BuildAnzFixture(rows))
        {
            (await importer.ImportXlsxAsync(first, "u1")).Imported.Should().Be(2);
        }
        using (var second = BuildAnzFixture(rows))
        {
            var r = await importer.ImportXlsxAsync(second, "u1");
            r.Imported.Should().Be(0);
            r.Skipped.Should().Be(2);
        }

        db.Expenses.Should().HaveCount(2); // no duplicates
    }

    [Fact]
    public async Task Different_users_import_independently()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        var importer = new AnzStatementImporter(db, new CategorizationService(db));

        var row = new[] { new Row("2026-11-20", "Eft-Pos", "Blossom Court", "", "", "", -21m) };

        using (var s = BuildAnzFixture(row))
            (await importer.ImportXlsxAsync(s, "alice")).Imported.Should().Be(1);
        using (var s = BuildAnzFixture(row))
            (await importer.ImportXlsxAsync(s, "bob")).Imported.Should().Be(1);

        db.Expenses.Should().HaveCount(2);
        db.Expenses.Count(e => e.UserId == "alice").Should().Be(1);
        db.Expenses.Count(e => e.UserId == "bob").Should().Be(1);
    }

    [Fact]
    public async Task Missing_transaction_date_header_throws_a_clear_error()
    {
        using var db = TestDbContextFactory.CreateInMemory();
        var importer = new AnzStatementImporter(db, new CategorizationService(db));

        using var ms = new MemoryStream();
        using (var wb = new XLWorkbook())
        {
            var ws = wb.AddWorksheet("Sheet1");
            ws.Cell("A1").Value = "Not an ANZ file";
            wb.SaveAs(ms);
        }
        ms.Position = 0;

        var act = () => importer.ImportXlsxAsync(ms, "u1");
        await act.Should().ThrowAsync<InvalidOperationException>()
            .WithMessage("*Transaction Date*");
    }

    // ---------------- helpers ----------------

    private record Row(
        string TransactionDate,
        string Type,
        string Details,
        string Particulars,
        string Code,
        string Reference,
        decimal Amount);

    /// <summary>
    /// Builds an in-memory xlsx that mimics the ANZ export shape: a header
    /// row with the expected column names plus data rows below.
    /// </summary>
    private static MemoryStream BuildAnzFixture(IEnumerable<Row> rows)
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

        int r = 2;
        foreach (var row in rows)
        {
            ws.Cell(r, 1).Value = DateTime.Parse(row.TransactionDate);
            ws.Cell(r, 2).Value = DateTime.Parse(row.TransactionDate);
            ws.Cell(r, 3).Value = row.Type;
            ws.Cell(r, 4).Value = row.Details;
            ws.Cell(r, 5).Value = row.Particulars;
            ws.Cell(r, 6).Value = row.Code;
            ws.Cell(r, 7).Value = row.Reference;
            ws.Cell(r, 8).Value = row.Amount;
            ws.Cell(r, 9).Value = 0m; // balance, unused by importer
            r++;
        }

        wb.SaveAs(ms);
        ms.Position = 0;
        return ms;
    }
}
