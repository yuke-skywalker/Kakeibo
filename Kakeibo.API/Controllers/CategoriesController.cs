using System.Security.Claims;
using Kakeibo.Infrastructure.Data;
using Kakeibo.Infrastructure.Models;
using Kakeibo.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class CategoriesController : ControllerBase
{
    private readonly AppDbContext _db;

    public CategoriesController(AppDbContext db) => _db = db;

    private string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException("Missing user id claim.");

    public record CategoryInfo(
        string Name,
        int ExpenseCount,
        decimal TotalSpent,
        decimal SpentThisMonth,
        bool IsExcludedFromReports,
        decimal? MonthlyBudget,
        int? CategoryGroupId,
        string? CategoryGroupName,
        bool HasRule,
        bool IsHardcoded);

    [HttpGet]
    public async Task<IActionResult> GetNames(CancellationToken ct)
    {
        return Ok(await BuildNameListAsync(ct));
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats(CancellationToken ct)
    {
        var monthStart = new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var expenses = await _db.Expenses
            .Where(e => e.UserId == CurrentUserId)
            .Select(e => new { e.Category, e.Amount, e.Date, e.IsExcludedFromReports, e.TransactionType })
            .ToListAsync(ct);

        var rules = await _db.CategoryRules
            .Where(r => r.UserId == CurrentUserId)
            .Select(r => r.Category)
            .ToListAsync(ct);

        var settings = await _db.CategorySettings
            .Where(s => s.UserId == CurrentUserId)
            .Include(s => s.CategoryGroup)
            .ToListAsync(ct);
        var settingsByName = settings.ToDictionary(s => s.Name, StringComparer.OrdinalIgnoreCase);

        var allNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var c in CategoryRules.HardcodedCategories) allNames.Add(c);
        foreach (var e in expenses) if (!string.IsNullOrWhiteSpace(e.Category)) allNames.Add(e.Category);
        foreach (var r in rules) if (!string.IsNullOrWhiteSpace(r)) allNames.Add(r);
        foreach (var s in settings) if (!string.IsNullOrWhiteSpace(s.Name)) allNames.Add(s.Name);

        static bool IsRefund(string? type) =>
            type != null && type.Contains("refund", StringComparison.OrdinalIgnoreCase);

        var expenseStats = expenses
            .GroupBy(e => e.Category, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                g => g.Key,
                g => new
                {
                    Count = g.Count(),
                    Total = g.Where(e => e.Amount < 0 || IsRefund(e.TransactionType))
                             .Sum(e => -e.Amount),
                    SpentThisMonth = g.Where(e => !e.IsExcludedFromReports && e.Date >= monthStart
                                                    && (e.Amount < 0 || IsRefund(e.TransactionType)))
                                      .Sum(e => -e.Amount),
                },
                StringComparer.OrdinalIgnoreCase);

        var ruleSet = new HashSet<string>(rules, StringComparer.OrdinalIgnoreCase);
        var hardcodedSet = new HashSet<string>(CategoryRules.HardcodedCategories, StringComparer.OrdinalIgnoreCase);

        var result = allNames
            .Select(n => new CategoryInfo(
                Name: n,
                ExpenseCount: expenseStats.TryGetValue(n, out var s) ? s.Count : 0,
                TotalSpent: expenseStats.TryGetValue(n, out var s2) ? s2.Total : 0m,
                SpentThisMonth: expenseStats.TryGetValue(n, out var s3) ? s3.SpentThisMonth : 0m,
                IsExcludedFromReports: settingsByName.TryGetValue(n, out var cfg) && cfg.IsExcludedFromReports,
                MonthlyBudget: settingsByName.TryGetValue(n, out var cfg2) ? cfg2.MonthlyBudget : null,
                CategoryGroupId: settingsByName.TryGetValue(n, out var cfg3) ? cfg3.CategoryGroupId : null,
                CategoryGroupName: settingsByName.TryGetValue(n, out var cfg4) ? cfg4.CategoryGroup?.Name : null,
                HasRule: ruleSet.Contains(n),
                IsHardcoded: hardcodedSet.Contains(n)))
            .OrderByDescending(c => c.TotalSpent)
            .ThenBy(c => c.Name)
            .ToList();

        return Ok(result);
    }

    public record UpdateCategoryRequest(bool? IsExcludedFromReports, decimal? MonthlyBudget, int? CategoryGroupId);

    [HttpPut("{name}")]
    public async Task<IActionResult> Update(string name, UpdateCategoryRequest req, CancellationToken ct)
    {
        var trimmed = (name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
            return BadRequest(new { error = "Category name required." });

        var setting = await _db.CategorySettings
            .FirstOrDefaultAsync(s => s.UserId == CurrentUserId && s.Name == trimmed, ct);

        if (setting is null)
        {
            setting = new CategorySetting
            {
                UserId = CurrentUserId,
                Name = trimmed,
                IsExcludedFromReports = req.IsExcludedFromReports ?? false,
                MonthlyBudget = req.MonthlyBudget,
                CategoryGroupId = req.CategoryGroupId == -1 ? null : req.CategoryGroupId,
            };
            _db.CategorySettings.Add(setting);
        }
        else
        {
            if (req.IsExcludedFromReports is not null) setting.IsExcludedFromReports = req.IsExcludedFromReports.Value;
            if (req.MonthlyBudget is not null) setting.MonthlyBudget = req.MonthlyBudget < 0 ? null : req.MonthlyBudget;
            if (req.CategoryGroupId is not null)
                setting.CategoryGroupId = req.CategoryGroupId == -1 ? null : req.CategoryGroupId;
        }

        await _db.SaveChangesAsync(ct);
        return Ok(new { setting.Name, setting.IsExcludedFromReports, setting.MonthlyBudget, setting.CategoryGroupId });
    }

    private async Task<List<string>> BuildNameListAsync(CancellationToken ct)
    {
        var fromExpenses = await _db.Expenses
            .Where(e => e.UserId == CurrentUserId && e.Category != CategoryRules.Uncategorized)
            .Select(e => e.Category)
            .Distinct()
            .ToListAsync(ct);

        var fromRules = await _db.CategoryRules
            .Where(r => r.UserId == CurrentUserId)
            .Select(r => r.Category)
            .Distinct()
            .ToListAsync(ct);

        var fromSettings = await _db.CategorySettings
            .Where(s => s.UserId == CurrentUserId)
            .Select(s => s.Name)
            .ToListAsync(ct);

        return CategoryRules.HardcodedCategories
            .Concat(fromExpenses)
            .Concat(fromRules)
            .Concat(fromSettings)
            .Select(c => c.Trim())
            .Where(c => !string.IsNullOrEmpty(c))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(c => c)
            .ToList();
    }
}
