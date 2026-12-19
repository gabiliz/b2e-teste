using B2e.Products.Domain.Entities;
using B2e.Products.Domain.Repositories;
using Microsoft.EntityFrameworkCore;

namespace B2e.Products.Infrastructure.Persistence.Repositories;

public class UserRepository(AppDbContext db) : IUserRepository
{
    public Task<User?> GetByUsernameAsync(string username, CancellationToken ct) =>
        db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Username == username, ct);
}
