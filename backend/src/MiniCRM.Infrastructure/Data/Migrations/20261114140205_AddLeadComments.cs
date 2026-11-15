using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MiniCRM.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddLeadComments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LeadComments",
                columns: table => new
                {
                    CommentId = table.Column<Guid>(type: "uuid", nullable: false),
                    CompanyId = table.Column<Guid>(type: "uuid", nullable: false),
                    LeadId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Body = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LeadComments", x => x.CommentId);
                    table.ForeignKey(
                        name: "FK_LeadComments_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "CompanyId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_LeadComments_Leads_CompanyId_LeadId",
                        columns: x => new { x.CompanyId, x.LeadId },
                        principalTable: "Leads",
                        principalColumns: new[] { "CompanyId", "LeadId" },
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_LeadComments_Users_AuthorUserId",
                        column: x => x.AuthorUserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LeadComments_AuthorUserId",
                table: "LeadComments",
                column: "AuthorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_LeadComments_CompanyId_LeadId_CreatedAt",
                table: "LeadComments",
                columns: new[] { "CompanyId", "LeadId", "CreatedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LeadComments");
        }
    }
}
