using B2e.Products.Domain.Entities;

namespace B2e.Products.Domain.Repositories;

public interface IProductRepository
{
    /// <param name="search">Part of the name, case and accent insensitive. Null returns everything.</param>
    Task<(IReadOnlyList<Product> Items, int Total)> ListPagedAsync(
        string? search, int page, int pageSize, bool descending, CancellationToken ct);

    /// <summary>Every product ordered by name, streamed row by row from the database.</summary>
    IAsyncEnumerable<Product> StreamAll();

    Task<Product?> GetByIdAsync(int id, CancellationToken ct);
    Task AddAsync(Product product, CancellationToken ct);
    void Remove(Product product);

    /// <summary>Sets the version the user was editing; saving fails if the row has changed since.</summary>
    void SetExpectedVersion(Product product, byte[] version);

    /// <exception cref="Exceptions.ConcurrencyConflictException">The row changed after it was read.</exception>
    Task SaveChangesAsync(CancellationToken ct);
}
