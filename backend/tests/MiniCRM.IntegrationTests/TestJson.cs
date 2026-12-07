using System.Text.Json;
using System.Text.Json.Serialization;

namespace MiniCRM.IntegrationTests;

/// <summary>
/// JSON options matching the API's wire format (see ConfigureHttpJsonOptions in Program.cs):
/// enums are serialized as strings, so test clients must read them the same way.
/// </summary>
internal static class TestJson
{
    public static JsonSerializerOptions CreateOptions() => new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };
}
