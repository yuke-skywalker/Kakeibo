namespace Kakeibo.Infrastructure.Models;

public class CategorySetting
{
    public int Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public ApplicationUser? User { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsExcludedFromReports { get; set; }
    public decimal? MonthlyBudget { get; set; }
}
