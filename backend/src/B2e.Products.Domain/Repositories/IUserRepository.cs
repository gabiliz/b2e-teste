using B2e.Products.Domain.Entities;

namespace B2e.Products.Domain.Repositories;

public interface IUserRepository
{
    Task<User?> GetByUsernameAsync(string username, CancellationToken ct);
}
