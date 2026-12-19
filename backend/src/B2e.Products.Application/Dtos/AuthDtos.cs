using System.ComponentModel.DataAnnotations;

namespace B2e.Products.Application.Dtos;

/// <summary>Credentials of a user registered by the database script.</summary>
public record LoginRequest
{
    /// <summary>Username. Leading and trailing spaces are ignored.</summary>
    /// <example>admin</example>
    [Required(ErrorMessage = "Informe o login.")]
    public string Username { get; init; } = default!;

    /// <summary>Plain password; it is only compared with the stored BCrypt hash.</summary>
    /// <example>Admin@123</example>
    [Required(ErrorMessage = "Informe a senha.")]
    public string Password { get; init; } = default!;
}

/// <summary>Successful sign-in. The token never leaves the API: it goes into an httpOnly cookie.</summary>
public record LoginResult(string Token, DateTime ExpiresAt, string Username);

/// <summary>The signed-in user. The token itself travels only in the httpOnly session cookie.</summary>
public record SessionResponse
{
    /// <summary>Authenticated username.</summary>
    /// <example>admin</example>
    public required string Username { get; init; }

    /// <summary>When the session expires (UTC).</summary>
    /// <example>2026-12-18T22:00:00Z</example>
    public required DateTime ExpiresAt { get; init; }
}
