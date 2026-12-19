using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace B2e.Products.Infrastructure.Persistence.Configurations;

internal static class Converters
{
    /// <summary>
    /// SQL Server does not store DateTimeKind. Marking values as UTC makes the JSON end with "Z",
    /// so the browser converts them to the viewer's time zone.
    /// </summary>
    public static readonly ValueConverter<DateTime, DateTime> UtcDateTime = new(
        v => v,
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
}
