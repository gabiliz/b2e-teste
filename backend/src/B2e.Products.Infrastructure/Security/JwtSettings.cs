using System.Text;

namespace B2e.Products.Infrastructure.Security;

public class JwtSettings
{
    public const string Section = "Jwt";

    /// <summary>HMAC-SHA256 needs a key of at least 256 bits.</summary>
    public const int MinKeyBytes = 32;

    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public int ExpirationMinutes { get; set; } = 60;

    /// <summary>Fails at startup instead of on the first sign-in.</summary>
    /// <exception cref="InvalidOperationException">The settings are missing or too weak.</exception>
    public void Validate()
    {
        if (Encoding.UTF8.GetByteCount(Key) < MinKeyBytes)
            throw new InvalidOperationException($"Jwt:Key must have at least {MinKeyBytes} bytes (256 bits).");
        if (string.IsNullOrWhiteSpace(Issuer) || string.IsNullOrWhiteSpace(Audience))
            throw new InvalidOperationException("Jwt:Issuer and Jwt:Audience are required.");
        if (ExpirationMinutes <= 0)
            throw new InvalidOperationException("Jwt:ExpirationMinutes must be greater than zero.");
    }
}
