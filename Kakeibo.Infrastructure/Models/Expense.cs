namespace Kakeibo.Infrastructure.Models;

public class Expense
{
    public int Id { get; set; }
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }

    // Legacy: composite "Type | Details | Particulars | Code | Reference" string.
    // Kept so the dedup fingerprint stays stable across re-imports of older files.
    public string? Description { get; set; }

    // Bank-provided fields (nullable because older rows may not have them populated).
    public string? TransactionType { get; set; }
    public string? Details { get; set; }
    public string? Particulars { get; set; }
    public string? Code { get; set; }
    public string? Reference { get; set; }

    // User-added note.
    public string? Note { get; set; }

    public bool IsManuallyCategorised { get; set; }
    public bool IsExcludedFromReports { get; set; }

    public string UserId { get; set; } = string.Empty;
    public ApplicationUser? User { get; set; }
}
