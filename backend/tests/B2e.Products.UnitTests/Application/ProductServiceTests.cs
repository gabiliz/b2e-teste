using B2e.Products.Application.Dtos;
using B2e.Products.Application.Services;
using B2e.Products.Domain.Exceptions;
using B2e.Products.UnitTests.Fakes;

namespace B2e.Products.UnitTests.Application;

public class ProductServiceTests
{
    private readonly FakeProductRepository _repository = new();
    private readonly FakeExcelExporter _excel = new();
    private readonly ProductService _service;

    public ProductServiceTests() => _service = new ProductService(_repository, _excel);

    private static UpdateProductRequest Update(string name, decimal price) =>
        new() { Name = name, Price = price, Version = FakeProductRepository.InitialVersion };

    [Fact]
    public async Task List_WithOutOfRangePageAndSize_Normalizes()
    {
        await _service.ListAsync(search: "   ", page: 0, pageSize: 500, SortDirection.Desc, default);

        Assert.Equal((null, 1, ProductService.MaxPageSize, true), _repository.LastListing);
    }

    [Fact]
    public async Task List_WithSearch_FiltersAndTrims()
    {
        _repository.Seed("Caneca azul", 10m);
        _repository.Seed("Garrafa", 20m);
        _repository.Seed("Caneca térmica", 30m);

        var result = await _service.ListAsync(search: "  caneca ", 1, 10, SortDirection.Asc, default);

        Assert.Equal("caneca", _repository.LastListing!.Value.Search);
        Assert.Equal(2, result.TotalItems);
        Assert.Equal(1, result.TotalPages);
    }

    [Fact]
    public async Task List_RoundsTotalPagesUp()
    {
        for (var i = 1; i <= 12; i++) _repository.Seed($"Produto {i}", i);

        var result = await _service.ListAsync(search: null, page: 3, pageSize: 5, SortDirection.Asc, default);

        Assert.Equal(12, result.TotalItems);
        Assert.Equal(3, result.TotalPages);
        Assert.Equal(2, result.Items.Count);
    }

    [Fact]
    public async Task List_WithoutProducts_ReturnsZeroPages()
    {
        var result = await _service.ListAsync(null, 1, 10, SortDirection.Asc, default);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalPages);
    }

    [Fact]
    public async Task Create_SavesAndReturnsTheProduct()
    {
        var dto = await _service.CreateAsync(new CreateProductRequest { Name = "  Caneca  ", Price = 79.999m }, default);

        Assert.Equal("Caneca", dto.Name);
        Assert.Equal(80.00m, dto.Price);
        Assert.Equal(1, _repository.SaveCount);
    }

    [Fact]
    public async Task Update_ExistingProduct_ChangesAndSaves()
    {
        var id = _repository.Seed("Caneca", 10m);

        var updated = await _service.UpdateAsync(id, Update("Caneca térmica", 20m), default);

        Assert.Equal("Caneca térmica", updated!.Name);
        Assert.Equal(1, _repository.SaveCount);
    }

    [Fact]
    public async Task Update_ProductChangedBySomeoneElse_ThrowsConflictWithoutSaving()
    {
        var id = _repository.Seed("Caneca", 10m);
        _repository.ChangeElsewhere(id);

        await Assert.ThrowsAsync<ConcurrencyConflictException>(() =>
            _service.UpdateAsync(id, Update("Caneca térmica", 20m), default));
        Assert.Equal(0, _repository.SaveCount);
    }

    [Fact]
    public async Task Update_MissingProduct_ReturnsNullWithoutSaving()
    {
        var updated = await _service.UpdateAsync(999, Update("X", 1m), default);

        Assert.Null(updated);
        Assert.Equal(0, _repository.SaveCount);
    }

    [Fact]
    public async Task Delete_ExistingProduct_RemovesAndSaves()
    {
        var id = _repository.Seed("Caneca", 10m);

        var deleted = await _service.DeleteAsync(id, default);

        Assert.True(deleted);
        Assert.False(_repository.Contains(id));
        Assert.Equal(1, _repository.SaveCount);
    }

    [Fact]
    public async Task Delete_MissingProduct_ReturnsFalse()
    {
        Assert.False(await _service.DeleteAsync(999, default));
    }

    [Fact]
    public async Task ExportExcel_SendsEveryProductToTheExporter()
    {
        for (var i = 1; i <= 12; i++) _repository.Seed($"Produto {i}", i);

        using var destination = new MemoryStream();
        await _service.ExportExcelAsync(destination, default);

        Assert.True(destination.Length > 0);
        Assert.Equal(12, _excel.ExportedCount);
    }
}
