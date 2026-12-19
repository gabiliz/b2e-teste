using B2e.Products.Application.Abstractions;
using B2e.Products.Application.Dtos;
using B2e.Products.Domain.Entities;
using B2e.Products.Domain.Repositories;

namespace B2e.Products.Application.Services;

public interface IProductService
{
    Task<PagedResult<ProductDto>> ListAsync(string? search, int page, int pageSize, SortDirection sort, CancellationToken ct);
    Task<ProductDto?> GetAsync(int id, CancellationToken ct);
    Task<ProductDto> CreateAsync(CreateProductRequest request, CancellationToken ct);

    /// <returns>The updated product with its new version, or null if it does not exist.</returns>
    /// <exception cref="Domain.Exceptions.ConcurrencyConflictException">Someone else changed the product first.</exception>
    Task<ProductDto?> UpdateAsync(int id, UpdateProductRequest request, CancellationToken ct);

    Task<bool> DeleteAsync(int id, CancellationToken ct);
    Task ExportExcelAsync(Stream destination, CancellationToken ct);
}

public class ProductService(IProductRepository products, IExcelExporter excel) : IProductService
{
    public const int MaxPageSize = 100;

    public async Task<PagedResult<ProductDto>> ListAsync(
        string? search, int page, int pageSize, SortDirection sort, CancellationToken ct)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, MaxPageSize);
        search = string.IsNullOrWhiteSpace(search) ? null : search.Trim();
        if (search is { Length: > Product.NameMaxLength }) search = search[..Product.NameMaxLength];

        var (items, total) = await products.ListPagedAsync(search, page, pageSize, sort == SortDirection.Desc, ct);

        return new PagedResult<ProductDto>
        {
            Items = items.Select(ToDto).ToList(),
            Page = page,
            PageSize = pageSize,
            TotalItems = total,
            TotalPages = (int)Math.Ceiling(total / (double)pageSize),
        };
    }

    public async Task<ProductDto?> GetAsync(int id, CancellationToken ct)
    {
        var product = await products.GetByIdAsync(id, ct);
        return product is null ? null : ToDto(product);
    }

    public async Task<ProductDto> CreateAsync(CreateProductRequest request, CancellationToken ct)
    {
        var product = new Product(request.Name, request.Price);
        await products.AddAsync(product, ct);
        await products.SaveChangesAsync(ct);
        return ToDto(product);
    }

    public async Task<ProductDto?> UpdateAsync(int id, UpdateProductRequest request, CancellationToken ct)
    {
        var product = await products.GetByIdAsync(id, ct);
        if (product is null) return null;

        product.Update(request.Name, request.Price);
        products.SetExpectedVersion(product, request.Version);
        await products.SaveChangesAsync(ct);
        return ToDto(product);
    }

    public async Task<bool> DeleteAsync(int id, CancellationToken ct)
    {
        var product = await products.GetByIdAsync(id, ct);
        if (product is null) return false;

        products.Remove(product);
        await products.SaveChangesAsync(ct);
        return true;
    }

    public Task ExportExcelAsync(Stream destination, CancellationToken ct) =>
        excel.ExportProductsAsync(products.StreamAll(), destination, ct);

    private static ProductDto ToDto(Product p) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Price = p.Price,
        CreatedAt = p.CreatedAt,
        Version = p.Version,
    };
}
