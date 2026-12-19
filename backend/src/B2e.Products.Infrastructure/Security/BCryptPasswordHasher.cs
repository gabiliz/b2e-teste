using B2e.Products.Application.Abstractions;
using Microsoft.Extensions.Logging;

namespace B2e.Products.Infrastructure.Security;

/// <summary>The BCrypt hash carries its own salt and cost, as in database/04_insert_user.sql.</summary>
public sealed partial class BCryptPasswordHasher(ILogger<BCryptPasswordHasher> logger) : IPasswordHasher
{
    // Valid hash with the same cost (11) as real ones, for a discarded random password.
    private const string DummyHash = "$2a$11$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

    public bool Verify(string password, string? hash)
    {
        if (hash is null)
        {
            BCrypt.Net.BCrypt.Verify(password, DummyHash);
            return false;
        }

        try
        {
            return BCrypt.Net.BCrypt.Verify(password, hash);
        }
        catch (BCrypt.Net.SaltParseException exception)
        {
            // A malformed hash in the database is a data problem, not a wrong password: the login is
            // refused, and the log tells operations to fix the record.
            LogInvalidHash(logger, exception);
            return false;
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Stored password hash is not a valid BCrypt hash")]
    private static partial void LogInvalidHash(ILogger logger, Exception exception);
}
