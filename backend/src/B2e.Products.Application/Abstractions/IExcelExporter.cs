using B2e.Products.Domain.Entities;

namespace B2e.Products.Application.Abstractions;

public interface IExcelExporter
{
    /// <summary>Writes the .xlsx straight to <paramref name="destination"/>, one product at a time.</summary>
    Task ExportProductsAsync(IAsyncEnumerable<Product> products, Stream destination, CancellationToken ct);
}
