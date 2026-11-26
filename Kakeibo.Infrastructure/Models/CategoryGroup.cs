namespace Kakeibo.Infrastructure.Models;

public class CategoryGroup
{
    public int Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public ApplicationUser? User { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal? MonthlyBudget { get; set; }

    public ICollection<CategorySetting> Members { get; set; } = new List<CategorySetting>();
}
