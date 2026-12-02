namespace MiniCRM.Application.Common.Exceptions;

/// <summary>The WhatsApp Cloud API rejected or failed an outbound message.</summary>
public class WhatsAppSendException : Exception
{
    public int? UpstreamStatusCode { get; }

    public WhatsAppSendException(string message, int? upstreamStatusCode = null)
        : base(message)
    {
        UpstreamStatusCode = upstreamStatusCode;
    }
}
