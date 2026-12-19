using B2e.Products.Application.Abstractions;
using B2e.Products.Application.Dtos;
using B2e.Products.Domain.Repositories;

namespace B2e.Products.Application.Services;

public interface IAuthService
{
    /// <returns>The token, or null when the username or password is wrong.</returns>
    Task<LoginResult?> LoginAsync(LoginRequest request, CancellationToken ct);
}

public class AuthService(
    IUserRepository users,
    IPasswordHasher passwordHasher,
    ITokenService tokenService) : IAuthService
{
    public async Task<LoginResult?> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var user = await users.GetByUsernameAsync(request.Username.Trim(), ct);

        // Always verify, even for unknown users, so both failures take the same time.
        var passwordMatches = passwordHasher.Verify(request.Password, user?.PasswordHash);
        if (user is null || !passwordMatches)
            return null;

        var (token, expiresAt) = tokenService.Generate(user);
        return new LoginResult(token, expiresAt, user.Username);
    }
}
