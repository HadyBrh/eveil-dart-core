using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HyveReactApp.Server.Migrations
{
    /// <inheritdoc />
    public partial class ArabicSwitch : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "HideArabic",
                table: "SiteContents",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HideArabic",
                table: "SiteContents");
        }
    }
}
