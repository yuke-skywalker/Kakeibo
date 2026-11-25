using Kakeibo.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Kakeibo.Infrastructure.Services;

public class CategorizationService
{
    private readonly AppDbContext _db;

    public CategorizationService(AppDbContext db) => _db = db;

    public async Task<Func<string?, decimal, string>> BuildCategorizerAsync(string userId, CancellationToken ct = default)
    {
        var userRules = await _db.CategoryRules
            .Where(r => r.UserId == userId)
            .OrderBy(r => r.Id)
            .Select(r => new { r.Pattern, r.Category })
            .ToListAsync(ct);

        return (description, amount) =>
        {
            if (!string.IsNullOrWhiteSpace(description))
            {
                foreach (var rule in userRules)
                {
                    if (description.Contains(rule.Pattern, StringComparison.OrdinalIgnoreCase))
                        return rule.Category;
                }
            }
            return CategoryRules.Categorize(description, amount);
        };
    }
}
