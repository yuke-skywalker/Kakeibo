using System.Security.Claims;
using Kakeibo.Infrastructure.Data;
using Kakeibo.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class ExpensesController : ControllerBase
{
    private readonly AppDbContext _dbContext;
    private readonly AnzStatementImporter _importer;
    private readonly CategorizationService _categorizer;

    public ExpensesController(AppDbContext dbContext, AnzStatementImporter importer, CategorizationService categorizer)
    {
        _dbContext = dbContext;
        _importer = importer;
        _categorizer = categorizer;
    }

    private string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException("Missing user id claim.");

    [HttpGet]
    public async Task<IActionResult> GetExpenses()
    {
        var expenses = await _dbContext.Expenses
            .Where(e => e.UserId == CurrentUserId)
            .OrderByDescending(e => e.Date)
            .ToListAsync();
        return Ok(expenses);
    }

    [HttpPost("import")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<IActionResult> ImportExpenses(IFormFile file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { error = "No file uploaded." });

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext != ".xlsx")
            return BadRequest(new { error = $"Unsupported file type '{ext}'. Only .xlsx is supported for now." });

        try
        {
            await using var stream = file.OpenReadStream();
            var result = await _importer.ImportXlsxAsync(stream, CurrentUserId, ct);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("recategorize")]
    public async Task<IActionResult> Recategorize(CancellationToken ct)
    {
        var categorize = await _categorizer.BuildCategorizerAsync(CurrentUserId, ct);
        var expenses = await _dbContext.Expenses
            .Where(e => e.UserId == CurrentUserId && !e.IsManuallyCategorised)
            .ToListAsync(ct);

        int updated = 0;
        foreach (var e in expenses)
        {
            var next = categorize(e.Description, e.Amount);
            if (next != e.Category)
            {
                e.Category = next;
                updated++;
            }
        }

        if (updated > 0) await _dbContext.SaveChangesAsync(ct);
        return Ok(new { updated, total = expenses.Count });
    }

    public record UpdateExpenseRequest(string? Category, string? Note, decimal? Amount, DateTime? Date, bool? IsExcludedFromReports);

    public record BulkCategorizeRequest(List<int> Ids, string Category);

    [HttpPost("bulk-categorize")]
    public async Task<IActionResult> BulkCategorize(BulkCategorizeRequest req, CancellationToken ct)
    {
        if (req.Ids is null || req.Ids.Count == 0)
            return BadRequest(new { error = "No transactions selected." });
        if (string.IsNullOrWhiteSpace(req.Category))
            return BadRequest(new { error = "Category required." });

        var category = req.Category.Trim();
        var expenses = await _dbContext.Expenses
            .Where(e => e.UserId == CurrentUserId && req.Ids.Contains(e.Id))
            .ToListAsync(ct);

        foreach (var e in expenses)
        {
            if (e.Category != category)
            {
                e.Category = category;
                e.IsManuallyCategorised = true;
            }
        }

        await _dbContext.SaveChangesAsync(ct);
        return Ok(new { updated = expenses.Count });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UpdateExpenseRequest req, CancellationToken ct)
    {
        var expense = await _dbContext.Expenses.FindAsync([id], ct);
        if (expense is null || expense.UserId != CurrentUserId) return NotFound();

        if (!string.IsNullOrWhiteSpace(req.Category))
        {
            var next = req.Category.Trim();
            if (next != expense.Category)
            {
                expense.Category = next;
                expense.IsManuallyCategorised = true;
            }
        }
        if (req.Note is not null)
            expense.Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
        if (req.Amount is not null)
            expense.Amount = req.Amount.Value;
        if (req.Date is not null)
            expense.Date = DateTime.SpecifyKind(req.Date.Value.Date, DateTimeKind.Utc);
        if (req.IsExcludedFromReports is not null)
            expense.IsExcludedFromReports = req.IsExcludedFromReports.Value;

        await _dbContext.SaveChangesAsync(ct);
        return Ok(expense);
    }

    [HttpGet("ping")]
    [AllowAnonymous]
    public IActionResult Ping() => Ok("Expenses controller is reachable");
}
