using B2e.Products.Domain.Entities;
using B2e.Products.Domain.Exceptions;
using B2e.Products.Domain.Repositories;

namespace B2e.Products.UnitTests.Fakes;

/// <summary>In-memory repository that mimics EF Core's rowversion check.</summary>
public class FakeProductRepository : IProductRepository
{
    public static readonly byte[] InitialVersion = [0, 0, 0, 1];

    private readonly Dictionary<int, Product> _products = new();
    private readonly Dictionary<int, byte[]> _versions = new();
    private int _nextId = 1;
    private Product? _productWithExpectedVersion;
    private byte[]? _expectedVersion;

    public int SaveCount { get; private set; }
    public (string? Search, int Page, int PageSize, bool Descending)? LastListing { get; private set; }

    public int Seed(string name, decimal price)
    {
        var id = _nextId++;
        _products[id] = new Product(name, price);
        _versions[id] = InitialVersion;
        return id;
    }

    /// <summary>Simulates someone else saving the product.</summary>
    public void ChangeElsewhere(int id) => _versions[id] = [9, 9, 9, 9];

    public bool Contains(int id) => _products.ContainsKey(id);

    public Task<(IReadOnlyList<Product> Items, int Total)> ListPagedAsync(
        string? search, int page, int pageSize, bool descending, CancellationToken ct)
    {
        LastListing = (search, page, pageSize, descending);
        var filtered = _products.Values
            .Where(p => search is null || p.Name.Contains(search, StringComparison.OrdinalIgnoreCase))
            .ToList();
        var items = filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        return Task.FromResult<(IReadOnlyList<Product>, int)>((items, filtered.Count));
    }

    public async IAsyncEnumerable<Product> StreamAll()
    {
        foreach (var product in _products.Values)
        {
            await Task.Yield();
            yield return product;
        }
    }

    public Task<Product?> GetByIdAsync(int id, CancellationToken ct) =>
        Task.FromResult(_products.GetValueOrDefault(id));

    public Task AddAsync(Product product, CancellationToken ct)
    {
        _products[_nextId++] = product;
        return Task.CompletedTask;
    }

    public void Remove(Product product) => _products.Remove(IdOf(product));

    public void SetExpectedVersion(Product product, byte[] version)
    {
        _productWithExpectedVersion = product;
        _expectedVersion = version;
    }

    public Task SaveChangesAsync(CancellationToken ct)
    {
        if (_productWithExpectedVersion is not null)
        {
            var matches = _versions[IdOf(_productWithExpectedVersion)].SequenceEqual(_expectedVersion!);
            _productWithExpectedVersion = null;
            if (!matches) throw new ConcurrencyConflictException("Alterado por outra pessoa.");
        }

        SaveCount++;
        return Task.CompletedTask;
    }

    private int IdOf(Product product) => _products.First(kv => ReferenceEquals(kv.Value, product)).Key;
}
