using ClosedXML.Excel;
using Kakeibo.Infrastructure.Data;
using Kakeibo.Infrastructure.Models;
using Microsoft.EntityFrameworkCore;

namespace Kakeibo.Infrastructure.Services;

public sealed record ImportResult(int Imported, int Skipped);

public class AnzStatementImporter
{
    private readonly AppDbContext _db;
    private readonly CategorizationService _categorizer;

    public AnzStatementImporter(AppDbContext db, CategorizationService categorizer)
    {
        _db = db;
        _categorizer = categorizer;
    }

    public async Task<ImportResult> ImportXlsxAsync(Stream stream, string userId, CancellationToken ct = default)
    {
        var categorize = await _categorizer.BuildCategorizerAsync(userId, ct);

        using var workbook = new XLWorkbook(stream);
        var sheet = workbook.Worksheets.First();
        var rows = sheet.RowsUsed().ToList();

        var headerRowIndex = rows.FindIndex(r =>
            string.Equals(r.Cell(1).GetString().Trim(), "Transaction Date", StringComparison.OrdinalIgnoreCase));
        if (headerRowIndex < 0)
            throw new InvalidOperationException("Could not find the 'Transaction Date' header row. Is this an ANZ transaction export?");

        var headerRow = rows[headerRowIndex];
        var lastCol = headerRow.LastCellUsed()?.Address.ColumnNumber ?? 0;
        var headers = Enumerable.Range(1, lastCol)
            .Select(i => headerRow.Cell(i).GetString().Trim())
            .ToList();

        int Col(string name)
        {
            var idx = headers.FindIndex(h => string.Equals(h, name, StringComparison.OrdinalIgnoreCase));
            return idx + 1;
        }

        var dateCol = Col("Transaction Date");
        var typeCol = Col("Type");
        var detailsCol = Col("Details");
        var particularsCol = Col("Particulars");
        var codeCol = Col("Code");
        var referenceCol = Col("Reference");
        var amountCol = Col("Amount");

        if (dateCol == 0 || amountCol == 0)
            throw new InvalidOperationException("Required columns ('Transaction Date', 'Amount') missing from file.");

        var existingByKey = (await _db.Expenses
                .Where(e => e.UserId == userId)
                .ToListAsync(ct))
            .GroupBy(e => Fingerprint(e.Date, e.Amount, e.Description))
            .ToDictionary(g => g.Key, g => g.First());

        var toAdd = new List<Expense>();
        int skipped = 0, backfilled = 0;

        foreach (var row in rows.Skip(headerRowIndex + 1))
        {
            var dateCell = row.Cell(dateCol);
            var amountCell = row.Cell(amountCol);
            if (dateCell.IsEmpty() || amountCell.IsEmpty()) continue;

            if (!TryGetDate(dateCell, out var date)) continue;
            if (!TryGetDecimal(amountCell, out var amount)) continue;

            var transactionType = CellString(row, typeCol);
            var details = CellString(row, detailsCol);
            var particulars = CellString(row, particularsCol);
            var code = CellString(row, codeCol);
            var reference = CellString(row, referenceCol);

            var description = BuildDescription(transactionType, details, particulars, code, reference);

            var utcDate = DateTime.SpecifyKind(date.Date, DateTimeKind.Utc);
            var key = Fingerprint(utcDate, amount, description);
            if (existingByKey.TryGetValue(key, out var existing))
            {
                // Backfill the new fields on existing rows if they're null.
                var updated = false;
                if (existing.TransactionType is null && transactionType is not null) { existing.TransactionType = transactionType; updated = true; }
                if (existing.Details is null && details is not null) { existing.Details = details; updated = true; }
                if (existing.Particulars is null && particulars is not null) { existing.Particulars = particulars; updated = true; }
                if (existing.Code is null && code is not null) { existing.Code = code; updated = true; }
                if (existing.Reference is null && reference is not null) { existing.Reference = reference; updated = true; }
                if (updated) backfilled++;
                skipped++;
                continue;
            }

            var newExpense = new Expense
            {
                UserId = userId,
                Date = utcDate,
                Amount = amount,
                Description = description,
                TransactionType = transactionType,
                Details = details,
                Particulars = particulars,
                Code = code,
                Reference = reference,
                Category = categorize(description, amount),
            };
            toAdd.Add(newExpense);
            existingByKey[key] = newExpense;
        }

        if (toAdd.Count > 0)
        {
            _db.Expenses.AddRange(toAdd);
        }
        if (toAdd.Count > 0 || backfilled > 0)
        {
            await _db.SaveChangesAsync(ct);
        }

        return new ImportResult(toAdd.Count, skipped);
    }

    private static bool TryGetDate(IXLCell cell, out DateTime date)
    {
        try
        {
            if (cell.DataType == XLDataType.DateTime)
            {
                date = cell.GetDateTime();
                return true;
            }
            return DateTime.TryParse(cell.GetString(), out date);
        }
        catch
        {
            date = default;
            return false;
        }
    }

    private static bool TryGetDecimal(IXLCell cell, out decimal amount)
    {
        try
        {
            if (cell.DataType == XLDataType.Number)
            {
                amount = cell.GetValue<decimal>();
                return true;
            }
            return decimal.TryParse(cell.GetString(), out amount);
        }
        catch
        {
            amount = default;
            return false;
        }
    }

    private static string? CellString(IXLRow row, int colIndex)
    {
        if (colIndex <= 0) return null;
        var value = row.Cell(colIndex).GetString()?.Trim();
        return string.IsNullOrEmpty(value) ? null : value;
    }

    private static string BuildDescription(params string?[] parts) =>
        string.Join(" | ",
            parts.Select(p => (p ?? string.Empty).Trim())
                 .Where(p => !string.IsNullOrEmpty(p)));

    private static string Fingerprint(DateTime date, decimal amount, string? description) =>
        FormattableString.Invariant($"{date:yyyy-MM-dd}|{amount:F2}|{description}");
}
