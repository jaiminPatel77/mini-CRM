using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MiniCRM.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPerformanceIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_Leads_CompanyId_LastMessageAt",
                table: "Leads",
                columns: new[] { "CompanyId", "LastMessageAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Leads_CompanyId_WhatsAppUserId",
                table: "Leads",
                columns: new[] { "CompanyId", "WhatsAppUserId" });

            migrationBuilder.CreateIndex(
                name: "IX_LeadComments_CompanyId_CreatedAt",
                table: "LeadComments",
                columns: new[] { "CompanyId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_LeadActivities_CompanyId_CreatedAt",
                table: "LeadActivities",
                columns: new[] { "CompanyId", "CreatedAt" });

            // Login / user lookup compares lower("Email"); an expression index keeps that an index seek.
            if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("CREATE INDEX IF NOT EXISTS \"IX_Users_Email_Lower\" ON \"Users\" (lower(\"Email\"));");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("DROP INDEX IF EXISTS \"IX_Users_Email_Lower\";");
            }

            migrationBuilder.DropIndex(
                name: "IX_Leads_CompanyId_LastMessageAt",
                table: "Leads");

            migrationBuilder.DropIndex(
                name: "IX_Leads_CompanyId_WhatsAppUserId",
                table: "Leads");

            migrationBuilder.DropIndex(
                name: "IX_LeadComments_CompanyId_CreatedAt",
                table: "LeadComments");

            migrationBuilder.DropIndex(
                name: "IX_LeadActivities_CompanyId_CreatedAt",
                table: "LeadActivities");
        }
    }
}
