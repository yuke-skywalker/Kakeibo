using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kakeibo.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddIsExcludedFromReports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsExcludedFromReports",
                table: "Expenses",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsExcludedFromReports",
                table: "Expenses");
        }
    }
}
