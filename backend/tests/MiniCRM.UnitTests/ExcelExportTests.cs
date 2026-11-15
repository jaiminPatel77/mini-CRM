using ClosedXML.Excel;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class ExcelExportTests
{
    [Theory]
    [InlineData("=cmd|' /C calc'!A0", "'=cmd|' /C calc'!A0")]
    [InlineData("=1+1", "'=1+1")]
    [InlineData("+123456", "'+123456")]
    [InlineData("-2+3", "'-2+3")]
    [InlineData("@SUM(A1:A5)", "'@SUM(A1:A5)")]
    [InlineData("\tDDE_TEST", "'\tDDE_TEST")]
    [InlineData("\rDDE_TEST", "'\rDDE_TEST")]
    [InlineData(" =FORMULA", "' =FORMULA")]
    public void SanitizeCellForFormulaInjection_DangerousInput_PrefixesSingleQuote(string input, string expected)
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new ExcelExportService(db);

        var sanitized = service.SanitizeCellForFormulaInjection(input);

        Assert.Equal(expected, sanitized);
    }

    [Theory]
    [InlineData("Normal Customer Name", "Normal Customer Name")]
    [InlineData("9876543210", "9876543210")]
    [InlineData("", "")]
    [InlineData(null, "")]
    [InlineData("Acme Corp Ltd.", "Acme Corp Ltd.")]
    public void SanitizeCellForFormulaInjection_SafeInput_ReturnsOriginal(string? input, string expected)
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new ExcelExportService(db);

        var sanitized = service.SanitizeCellForFormulaInjection(input);

        Assert.Equal(expected, sanitized);
    }

    [Fact]
    public async Task ExportLeadsToExcel_ValidLeads_GeneratesExcelWithFormulaProtection()
    {
        var companyId = Guid.NewGuid();
        var tenantMock = new Mock<ITenantContext>();
        tenantMock.Setup(t => t.CurrentCompanyId).Returns(companyId);
        tenantMock.Setup(t => t.HasTenant).Returns(true);

        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);
        db.Database.EnsureCreated();

        var company = new Company
        {
            CompanyId = companyId,
            CompanyName = "Test Company",
            CompanyCode = "TC",
            Status = CompanyStatus.Active
        };
        db.Companies.Add(company);

        var lead1 = new Lead
        {
            LeadId = Guid.NewGuid(),
            CompanyId = companyId,
            CustomerName = "=cmd|' /C calc'!A0", // malicious formula
            PhoneNumber = "+919876543210",
            Status = LeadStatus.New,
            Source = LeadSource.WhatsApp,
            FirstMessage = "@SUM(A1:B1)",
            LastMessage = "+MaliciousLastMessage",
            CreatedAt = DateTime.UtcNow
        };

        var lead2 = new Lead
        {
            LeadId = Guid.NewGuid(),
            CompanyId = companyId,
            CustomerName = "Alice Wonderland",
            PhoneNumber = "9988776655",
            Status = LeadStatus.Converted,
            Source = LeadSource.Manual,
            FirstMessage = "Safe first message",
            LastMessage = "Safe last message",
            CreatedAt = DateTime.UtcNow
        };

        db.Leads.AddRange(lead1, lead2);
        await db.SaveChangesAsync();

        var service = new ExcelExportService(db);
        var request = new ExportLeadsRequest(ExportScope.All);

        var bytes = await service.ExportLeadsToExcelAsync(request);

        Assert.NotNull(bytes);
        Assert.NotEmpty(bytes);

        // Open with ClosedXML to verify structure
        using var ms = new MemoryStream(bytes);
        using var workbook = new XLWorkbook(ms);

        var worksheet = workbook.Worksheet("Leads");
        Assert.NotNull(worksheet);

        // Check headers
        Assert.Equal("Customer Name", worksheet.Cell(1, 1).GetString());
        Assert.Equal("Phone Number", worksheet.Cell(1, 2).GetString());
        Assert.Equal("Status", worksheet.Cell(1, 3).GetString());

        // Check rows count (header + 2 rows)
        Assert.Equal(3, worksheet.LastRowUsed()?.RowNumber());

        // Row 2 is lead2 (created later, OrderByDescending puts it first)
        var cellNameLead2 = worksheet.Cell(2, 1).GetString();
        Assert.Equal("Alice Wonderland", cellNameLead2);

        // Row 3 is lead1 (formula injection sanitized)
        var cellNameLead1 = worksheet.Cell(3, 1).GetString();
        Assert.Equal("=cmd|' /C calc'!A0", cellNameLead1); // Text content
        Assert.False(worksheet.Cell(3, 1).HasFormula); // Verified not a formula

        var cellFirstMsgLead1 = worksheet.Cell(3, 6).GetString();
        Assert.Equal("@SUM(A1:B1)", cellFirstMsgLead1);
        Assert.False(worksheet.Cell(3, 6).HasFormula);
    }
}
