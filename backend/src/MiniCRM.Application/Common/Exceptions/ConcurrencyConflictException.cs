namespace MiniCRM.Application.Common.Exceptions;

public class ConcurrencyConflictException : Exception
{
    public Guid EntityId { get; }
    public int ExpectedVersion { get; }
    public int CurrentVersion { get; }

    public ConcurrencyConflictException(Guid entityId, int expectedVersion, int currentVersion)
        : base($"The record (ID: {entityId}) was modified by another user. Your version: {expectedVersion}, Current version: {currentVersion}.")
    {
        EntityId = entityId;
        ExpectedVersion = expectedVersion;
        CurrentVersion = currentVersion;
    }
}

