using B2e.Products.Application.Abstractions;
using B2e.Products.Domain.Entities;
using B2e.Products.Domain.Repositories;

namespace B2e.Products.UnitTests.Fakes;

public class FakeUserRepository(params User[] users) : IUserRepository
{
    public Task<User?> GetByUsernameAsync(string username, CancellationToken ct) =>
        Task.FromResult(users.FirstOrDefault(u => u.Username == username));
}

/// <summary>Predictable "hash" so the tests do not depend on BCrypt.</summary>
public class FakePasswordHasher : IPasswordHasher
{
    public static string Hash(string password) => $"hash:{password}";

    public int VerifyCount { get; private set; }

    public bool Verify(string password, string? hash)
    {
        VerifyCount++;
        return hash is not null && Hash(password) == hash;
    }
}

public class FakeTokenService : ITokenService
{
    public (string Token, DateTime ExpiresAt) Generate(User user) =>
        ($"token-for-{user.Username}", new DateTime(2030, 1, 1, 0, 0, 0, DateTimeKind.Utc));
}

public class FakeExcelExporter : IExcelExporter
{
    public int ExportedCount { get; private set; }

    public async Task ExportProductsAsync(IAsyncEnumerable<Product> products, Stream destination, CancellationToken ct)
    {
        await foreach (var _ in products.WithCancellation(ct)) ExportedCount++;
        destination.WriteByte(1);
    }
}
