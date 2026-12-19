namespace B2e.Products.Infrastructure.Export;

public static class TimeZoneLoader
{
    public const string DefaultTimeZone = "America/Sao_Paulo";

    /// <summary>
    /// Loads an IANA time zone. Falls back to a fixed UTC-3 when the OS has no time zone
    /// database (some minimal Docker images); Brazil has had no daylight saving since 2019.
    /// </summary>
    public static TimeZoneInfo Load(string? id)
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(string.IsNullOrWhiteSpace(id) ? DefaultTimeZone : id);
        }
        catch (Exception e) when (e is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            return TimeZoneInfo.CreateCustomTimeZone("UTC-03", TimeSpan.FromHours(-3), "UTC-03", "UTC-03");
        }
    }
}
