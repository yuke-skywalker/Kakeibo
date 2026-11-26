using Kakeibo.Infrastructure.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Kakeibo.Infrastructure.Data;

public class AppDbContext : IdentityDbContext<ApplicationUser>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<CategoryRule> CategoryRules => Set<CategoryRule>();
    public DbSet<CategorySetting> CategorySettings => Set<CategorySetting>();
    public DbSet<CategoryGroup> CategoryGroups => Set<CategoryGroup>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Expense>(e =>
        {
            e.Property(x => x.Amount).HasPrecision(18, 2);
            e.HasOne(x => x.User)
             .WithMany(u => u.Expenses)
             .HasForeignKey(x => x.UserId)
             .OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.UserId, x.Date });
        });

        modelBuilder.Entity<CategoryRule>(r =>
        {
            r.HasOne(x => x.User)
             .WithMany()
             .HasForeignKey(x => x.UserId)
             .OnDelete(DeleteBehavior.Cascade);
            r.HasIndex(x => new { x.UserId, x.Pattern }).IsUnique();
        });

        modelBuilder.Entity<CategorySetting>(c =>
        {
            c.HasOne(x => x.User)
             .WithMany()
             .HasForeignKey(x => x.UserId)
             .OnDelete(DeleteBehavior.Cascade);
            c.HasIndex(x => new { x.UserId, x.Name }).IsUnique();
            c.Property(x => x.MonthlyBudget).HasPrecision(18, 2);

            c.HasOne(x => x.CategoryGroup)
             .WithMany(g => g.Members)
             .HasForeignKey(x => x.CategoryGroupId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<CategoryGroup>(g =>
        {
            g.HasOne(x => x.User)
             .WithMany()
             .HasForeignKey(x => x.UserId)
             .OnDelete(DeleteBehavior.Cascade);
            g.HasIndex(x => new { x.UserId, x.Name }).IsUnique();
            g.Property(x => x.MonthlyBudget).HasPrecision(18, 2);
        });
    }
}
