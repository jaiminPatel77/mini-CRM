using ClosedXML.Excel;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class ExcelExportService : IExcelExportService
{
    private readonly MiniCrmDbContext _db;

    public ExcelExportService(MiniCrmDbContext db)
    {
        _db = db;
    }

    public async Task<byte[]> ExportLeadsToExcelAsync(ExportLeadsRequest request, CancellationToken ct = default)
    {
        // Fail closed: without a tenant the EF query filter is disabled and every company's leads would be exported.
        if (!_db.HasTenant)
        {
            throw new InvalidOperationException("Lead export requires an active company tenant context.");
        }

        IQueryable<Lead> query = _db.Leads
            .AsNoTracking()
            .Include(l => l.AssignedToUser);

        switch (request.Scope)
        {
            case ExportScope.Selected:
                var selectedIds = request.SelectedLeadIds ?? new List<Guid>();
                query = query.Where(l => selectedIds.Contains(l.LeadId));
                break;

            case ExportScope.Filtered:
                if (request.Filter != null)
                {
                    var f = request.Filter;
                    if (!string.IsNullOrWhiteSpace(f.Search))
                    {
                        var search = f.Search.Trim().ToLower();
                        query = query.Where(l =>
                            l.CustomerName.ToLower().Contains(search) ||
                            (l.PhoneNumber != null && l.PhoneNumber.Contains(search)));
                    }

                    if (f.Status.HasValue)
                    {
                        query = query.Where(l => l.Status == f.Status.Value);
                    }

                    if (f.AssignedToUserId.HasValue)
                    {
                        query = query.Where(l => l.AssignedToUserId == f.AssignedToUserId.Value);
                    }

                    if (f.DateFrom.HasValue)
                    {
                        query = query.Where(l => l.CreatedAt >= f.DateFrom.Value);
                    }

                    if (f.DateTo.HasValue)
                    {
                        query = query.Where(l => l.CreatedAt <= f.DateTo.Value);
                    }
                }
                break;

            case ExportScope.All:
            default:
                // Export all leads within tenant (enforced by DbContext query filter)
                break;
        }

        var leads = await query.OrderByDescending(l => l.CreatedAt).ToListAsync(ct);

        using var workbook = new XLWorkbook();
        var worksheet = workbook.Worksheets.Add("Leads");

        // Define Header Row
        var headers = new[]
        {
            "Customer Name",
            "Phone Number",
            "Status",
            "Lead Source",
            "Assigned Employee",
            "First Message",
            "Last Message",
            "Created Date (UTC)",
            "Last Message Date (UTC)"
        };

        for (int i = 0; i < headers.Length; i++)
        {
            var cell = worksheet.Cell(1, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.Bold = true;
            cell.Style.Font.FontColor = XLColor.White;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#1E3A8A"); // Deep Corporate Blue
            cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        }
        worksheet.Row(1).Height = 26;

        // Populate Data Rows with Formula Injection Protection
        int rowIdx = 2;
        foreach (var lead in leads)
        {
            worksheet.Cell(rowIdx, 1).SetValue(SanitizeCellForFormulaInjection(lead.CustomerName));
            worksheet.Cell(rowIdx, 2).SetValue(SanitizeCellForFormulaInjection(lead.PhoneNumber ?? string.Empty));
            worksheet.Cell(rowIdx, 3).SetValue(lead.Status.ToString());
            worksheet.Cell(rowIdx, 4).SetValue(lead.Source.ToString());
            worksheet.Cell(rowIdx, 5).SetValue(SanitizeCellForFormulaInjection(lead.AssignedToUser?.FullName ?? "Unassigned"));
            worksheet.Cell(rowIdx, 6).SetValue(SanitizeCellForFormulaInjection(lead.FirstMessage ?? string.Empty));
            worksheet.Cell(rowIdx, 7).SetValue(SanitizeCellForFormulaInjection(lead.LastMessage ?? string.Empty));

            var createdCell = worksheet.Cell(rowIdx, 8);
            createdCell.SetValue(lead.CreatedAt.ToString("yyyy-MM-dd HH:mm:ss"));
            createdCell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

            var lastMsgCell = worksheet.Cell(rowIdx, 9);
            lastMsgCell.SetValue(lead.LastMessageAt.HasValue
                ? lead.LastMessageAt.Value.ToString("yyyy-MM-dd HH:mm:ss")
                : string.Empty);
            lastMsgCell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

            // Zebra striping
            if (rowIdx % 2 == 0)
            {
                worksheet.Row(rowIdx).Style.Fill.BackgroundColor = XLColor.FromHtml("#F8FAFC");
            }

            worksheet.Row(rowIdx).Height = 20;
            rowIdx++;
        }

        worksheet.Columns().AdjustToContents(10.0, 60.0);

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }

    public string SanitizeCellForFormulaInjection(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return string.Empty;
        }

        char first = value[0];
        if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r')
        {
            return "'" + value;
        }

        var trimmed = value.TrimStart(' ');
        if (trimmed.Length > 0)
        {
            char firstTrimmed = trimmed[0];
            if (firstTrimmed == '=' || firstTrimmed == '+' || firstTrimmed == '-' || firstTrimmed == '@' || firstTrimmed == '\t' || firstTrimmed == '\r')
            {
                return "'" + value;
            }
        }

        return value;
    }
}
