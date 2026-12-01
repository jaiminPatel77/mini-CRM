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
            // Take the most recent N messages, then present them oldest-first for the conversation view.
            // (Ordering ascending before Take would return the OLDEST N and hide every newer message.)
            .OrderByDescending(m => m.ReceivedAt)
            .Take(limit)
            .ToListAsync(ct);

        messages.Reverse();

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

