using B2e.Products.Domain.Entities;
using B2e.Products.Domain.Exceptions;
using B2e.Products.Domain.Repositories;
using Microsoft.EntityFrameworkCore;

namespace B2e.Products.Infrastructure.Persistence.Repositories;

public class ProductRepository(AppDbContext db) : IProductRepository
{
    // Case and accent insensitive: "agua" matches "Água".
    private const string SearchCollation = "Latin1_General_CI_AI";

    public async Task<(IReadOnlyList<Product> Items, int Total)> ListPagedAsync(
        string? search, int page, int pageSize, bool descending, CancellationToken ct)
    {
        var query = db.Products.AsNoTracking();

        // Translates to LIKE '%term%' with %, _ and [ escaped. It cannot use the index;
        // Full-Text Search would be the next step for millions of rows.
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(p => EF.Functions.Collate(p.Name, SearchCollation).Contains(search));

        var total = await query.CountAsync(ct);

        // The Id tie-breaker keeps the order stable across pages when names repeat.
        var ordered = descending
            ? query.OrderByDescending(p => p.Name).ThenByDescending(p => p.Id)
            : query.OrderBy(p => p.Name).ThenBy(p => p.Id);

        var items = await ordered
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return (items, total);
    }

    public IAsyncEnumerable<Product> StreamAll() =>
        db.Products.AsNoTracking()
            .OrderBy(p => p.Name).ThenBy(p => p.Id)
            .AsAsyncEnumerable();

    public Task<Product?> GetByIdAsync(int id, CancellationToken ct) =>
        db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task AddAsync(Product product, CancellationToken ct) =>
        await db.Products.AddAsync(product, ct);

    public void Remove(Product product) => db.Products.Remove(product);

    // EF then issues "UPDATE ... WHERE IdProduto = @id AND Versao = @originalVersion".
    public void SetExpectedVersion(Product product, byte[] version) =>
        db.Entry(product).Property(p => p.Version).OriginalValue = version;

    public async Task SaveChangesAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConcurrencyConflictException(
                "Este produto foi alterado ou excluído por outra pessoa enquanto você editava.");
        }
    }
}
