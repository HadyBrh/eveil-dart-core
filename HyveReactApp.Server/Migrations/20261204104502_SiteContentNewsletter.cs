using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HyveReactApp.Server.Migrations
{
    /// <inheritdoc />
    public partial class SiteContentNewsletter : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "NewsletterSubscribers",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Email = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: true),
                    Index = table.Column<int>(type: "int", nullable: false),
                    DateCreated = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DateUpdated = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    IsDisabled = table.Column<bool>(type: "bit", nullable: false),
                    ExtraData = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SerialNumber = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ChangeTracker = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NewsletterSubscribers", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SiteContents",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    HeroTitle = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    HeroSubtitle = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                    HeroButtonText = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    HeroImageUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    FeaturedTitle = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: true),
                    StoryEyebrow = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: true),
                    StoryTitle = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    StoryText = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    StoryButtonText = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    StoryImageUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    AboutTitle = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    AboutText = table.Column<string>(type: "nvarchar(max)", maxLength: 6000, nullable: true),
                    AboutImageUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    FooterTagline = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    NewsletterTitle = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: true),
                    NewsletterText = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                    Index = table.Column<int>(type: "int", nullable: false),
                    DateCreated = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DateUpdated = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    IsDisabled = table.Column<bool>(type: "bit", nullable: false),
                    ExtraData = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SerialNumber = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ChangeTracker = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SiteContents", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_NewsletterSubscribers_Email",
                table: "NewsletterSubscribers",
                column: "Email",
                unique: true,
                filter: "[Email] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "NewsletterSubscribers");

            migrationBuilder.DropTable(
                name: "SiteContents");
        }
    }
}
