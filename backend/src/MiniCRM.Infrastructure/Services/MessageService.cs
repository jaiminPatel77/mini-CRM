using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class MessageService : IMessageService
{
    private readonly MiniCrmDbContext _db;

    public MessageService(MiniCrmDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<MessageDto>> GetMessagesByLeadIdAsync(
        Guid leadId,
        int limit = 50,
        CancellationToken ct = default)
    {
        var messages = await _db.Messages
            .AsNoTracking()
            .Where(m => m.LeadId == leadId)
            .OrderBy(m => m.ReceivedAt)
            .Take(limit)
            .ToListAsync(ct);

        return messages.Select(m => new MessageDto(
            MessageId: m.MessageId,
            CompanyId: m.CompanyId,
            LeadId: m.LeadId,
            WhatsAppAccountId: m.WhatsAppAccountId,
            WhatsAppMessageId: m.WhatsAppMessageId,
            MessageContent: m.MessageContent,
            MessageType: m.MessageType,
            Direction: m.Direction,
            MediaId: m.MediaId,
            ReceivedAt: m.ReceivedAt,
            CreatedAt: m.CreatedAt
        )).ToList();
    }
}

