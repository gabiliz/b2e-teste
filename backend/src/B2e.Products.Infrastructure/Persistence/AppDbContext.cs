using B2e.Products.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace B2e.Products.Infrastructure.Persistence;

/// <summary>The schema is owned by the SQL scripts in /database; EF Core only maps to it.</summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
}
