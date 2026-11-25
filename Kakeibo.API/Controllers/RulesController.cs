using System.Security.Claims;
using Kakeibo.Infrastructure.Data;
using Kakeibo.Infrastructure.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class RulesController : ControllerBase
{
    private readonly AppDbContext _db;

    public RulesController(AppDbContext db) => _db = db;

    private string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException("Missing user id claim.");

    public record RuleResponse(int Id, string Pattern, string Category, DateTime CreatedAt);
    public record CreateRuleRequest(string Pattern, string Category, bool ApplyToExisting);
    public record CreateRuleResponse(int Id, string Pattern, string Category, int AppliedTo);

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var rules = await _db.CategoryRules
            .Where(r => r.UserId == CurrentUserId)
            .OrderBy(r => r.CreatedAt)
            .Select(r => new RuleResponse(r.Id, r.Pattern, r.Category, r.CreatedAt))
            .ToListAsync(ct);
        return Ok(rules);
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateRuleRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Pattern) || string.IsNullOrWhiteSpace(req.Category))
            return BadRequest(new { error = "Pattern and category are required." });

        var pattern = req.Pattern.Trim();
        var category = req.Category.Trim();

        var userRules = await _db.CategoryRules
            .Where(r => r.UserId == CurrentUserId)
            .ToListAsync(ct);

        var existing = userRules.FirstOrDefault(r =>
            string.Equals(r.Pattern, pattern, StringComparison.OrdinalIgnoreCase));

        if (existing is not null)
        {
            existing.Pattern = pattern; // keep latest casing
            existing.Category = category;
        }
        else
        {
            existing = new CategoryRule
            {
                UserId = CurrentUserId,
                Pattern = pattern,
                Category = category,
            };
            _db.CategoryRules.Add(existing);
        }

        int applied = 0;
        if (req.ApplyToExisting)
        {
            var uncategorised = await _db.Expenses
                .Where(e => e.UserId == CurrentUserId && e.Category == "Uncategorized")
                .ToListAsync(ct);

            foreach (var e in uncategorised)
            {
                if (!string.IsNullOrEmpty(e.Description)
                    && e.Description.Contains(pattern, StringComparison.OrdinalIgnoreCase))
                {
                    e.Category = category;
                    applied++;
                }
            }
        }

        await _db.SaveChangesAsync(ct);
        return Ok(new CreateRuleResponse(existing.Id, pattern, category, applied));
    }

    public record UpdateRuleRequest(string Pattern, string Category);

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UpdateRuleRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Pattern) || string.IsNullOrWhiteSpace(req.Category))
            return BadRequest(new { error = "Pattern and category are required." });

        var rule = await _db.CategoryRules.FindAsync([id], ct);
        if (rule is null || rule.UserId != CurrentUserId) return NotFound();

        var pattern = req.Pattern.Trim();
        var category = req.Category.Trim();

        var conflict = await _db.CategoryRules.AnyAsync(r =>
            r.UserId == CurrentUserId
            && r.Id != id
            && r.Pattern.ToUpper() == pattern.ToUpper(), ct);
        if (conflict)
            return BadRequest(new { error = $"Another rule already matches the pattern '{pattern}'." });

        rule.Pattern = pattern;
        rule.Category = category;
        await _db.SaveChangesAsync(ct);
        return Ok(new RuleResponse(rule.Id, rule.Pattern, rule.Category, rule.CreatedAt));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var rule = await _db.CategoryRules.FindAsync([id], ct);
        if (rule is null || rule.UserId != CurrentUserId) return NotFound();
        _db.CategoryRules.Remove(rule);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    public record ExportedRule(string Pattern, string Category);
    public record RuleBundle(string Version, DateTime ExportedAt, List<ExportedRule> Rules);
    public record ImportRuleBundleRequest(List<ExportedRule> Rules, bool ApplyToExisting);
    public record ImportResult(int Imported, int Skipped, int Applied);

    [HttpGet("export")]
    public async Task<IActionResult> Export(CancellationToken ct)
    {
        var rules = await _db.CategoryRules
            .Where(r => r.UserId == CurrentUserId)
            .OrderBy(r => r.CreatedAt)
            .Select(r => new ExportedRule(r.Pattern, r.Category))
            .ToListAsync(ct);

        var bundle = new RuleBundle("kakeibo-rules/v1", DateTime.UtcNow, rules);
        return Ok(bundle);
    }

    [HttpPost("import")]
    public async Task<IActionResult> Import(ImportRuleBundleRequest req, CancellationToken ct)
    {
        if (req.Rules is null || req.Rules.Count == 0)
            return BadRequest(new { error = "No rules in bundle." });

        var existingPatterns = await _db.CategoryRules
            .Where(r => r.UserId == CurrentUserId)
            .Select(r => r.Pattern)
            .ToListAsync(ct);
        var existingSet = existingPatterns.Select(p => p.ToUpperInvariant()).ToHashSet();

        int imported = 0, skipped = 0;
        var newRules = new List<CategoryRule>();
        foreach (var r in req.Rules)
        {
            if (string.IsNullOrWhiteSpace(r.Pattern) || string.IsNullOrWhiteSpace(r.Category)) { skipped++; continue; }
            if (r.Pattern.Length > 200 || r.Category.Length > 100) { skipped++; continue; }

            var pattern = r.Pattern.Trim();
            if (!existingSet.Add(pattern.ToUpperInvariant())) { skipped++; continue; }

            newRules.Add(new CategoryRule
            {
                UserId = CurrentUserId,
                Pattern = pattern,
                Category = r.Category.Trim(),
            });
            imported++;
        }

        if (newRules.Count > 0) _db.CategoryRules.AddRange(newRules);

        int applied = 0;
        if (req.ApplyToExisting && newRules.Count > 0)
        {
            var uncategorised = await _db.Expenses
                .Where(e => e.UserId == CurrentUserId && e.Category == "Uncategorized")
                .ToListAsync(ct);
            foreach (var e in uncategorised)
            {
                if (string.IsNullOrEmpty(e.Description)) continue;
                foreach (var rule in newRules)
                {
                    if (e.Description.Contains(rule.Pattern, StringComparison.OrdinalIgnoreCase))
                    {
                        e.Category = rule.Category;
                        applied++;
                        break;
                    }
                }
            }
        }

        await _db.SaveChangesAsync(ct);
        return Ok(new ImportResult(imported, skipped, applied));
    }
}
