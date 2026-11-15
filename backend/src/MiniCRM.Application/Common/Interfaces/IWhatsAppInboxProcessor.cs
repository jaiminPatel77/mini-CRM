namespace MiniCRM.Application.Common.Interfaces;

public interface IWhatsAppInboxProcessor
{
    Task<int> ProcessPendingInboxItemsAsync(CancellationToken ct = default);
    Task<bool> ProcessInboxItemAsync(Guid inboxId, CancellationToken ct = default);
}

