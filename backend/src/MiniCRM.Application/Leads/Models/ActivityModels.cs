using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Leads.Models;

public record LeadActivityDto(
    Guid ActivityId,
    Guid CompanyId,
    Guid LeadId,
    Guid? ActorUserId,
    string? ActorUserName,
    ActivityActionType ActionType,
    string? OldValue,
    string? NewValue,
    string? MetadataJson,
    DateTime CreatedAt
);

public record MessageDto(
    Guid MessageId,
    Guid CompanyId,
    Guid LeadId,
    Guid? WhatsAppAccountId,
    string? WhatsAppMessageId,
    string MessageContent,
    MessageType MessageType,
    MessageDirection Direction,
    string? MediaId,
    DateTime ReceivedAt,
    DateTime CreatedAt
);

