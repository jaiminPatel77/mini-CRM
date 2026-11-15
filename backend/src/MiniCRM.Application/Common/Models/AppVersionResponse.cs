namespace MiniCRM.Application.Common.Models;

public record AppVersionResponse(
    string ApiVersion,
    string MinClientVersion,
    DateTime ServerTimeUtc,
    string Environment
);

