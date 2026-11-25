using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kakeibo.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMonthlyBudget : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "MonthlyBudget",
                table: "CategorySettings",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MonthlyBudget",
                table: "CategorySettings");
        }
    }
}
