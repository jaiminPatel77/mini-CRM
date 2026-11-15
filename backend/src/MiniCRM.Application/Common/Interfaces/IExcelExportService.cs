using MiniCRM.Application.Leads.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IExcelExportService
{
    Task<byte[]> ExportLeadsToExcelAsync(ExportLeadsRequest request, CancellationToken ct = default);
    string SanitizeCellForFormulaInjection(string? value);
}

