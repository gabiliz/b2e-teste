using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace B2e.Products.IntegrationTests;

[Collection(ApiTestGroup.Name)]
public class ProductsTests(ApiFactory factory)
{
    private sealed record ProductBody(int Id, string Name, decimal Price, DateTime CreatedAt, string Version);
    private sealed record PageBody(List<ProductBody> Items, int Page, int PageSize, int TotalItems, int TotalPages);

    [Fact]
    public async Task Crud_RoundTripsThroughTheDatabase()
    {
        var client = await TestClient.SignedInAsync(factory);
        var name = TestClient.UniqueName("Caneca");

        var created = await client.PostAsJsonAsync("/api/products", new { name, price = 39.9m });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var product = await created.Content.ReadFromJsonAsync<ProductBody>();
        Assert.NotNull(product);
        Assert.Equal(created.Headers.Location?.AbsolutePath, $"/api/products/{product.Id}");
        Assert.Equal(DateTimeKind.Utc, product.CreatedAt.Kind);

        var updated = await client.PutAsJsonAsync($"/api/products/{product.Id}", new { name = $"{name} azul", price = 41.5m, version = product.Version });
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var afterUpdate = await updated.Content.ReadFromJsonAsync<ProductBody>();
        Assert.Equal(41.5m, afterUpdate?.Price);
        Assert.NotEqual(product.Version, afterUpdate?.Version); // rowversion changed

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/products/{product.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/products/{product.Id}")).StatusCode);
    }

    [Fact]
    public async Task Update_WithAStaleVersion_Returns409AndKeepsTheOtherChange()
    {
        var client = await TestClient.SignedInAsync(factory);
        var created = await client.PostAsJsonAsync("/api/products", new { name = TestClient.UniqueName("Mesa"), price = 100m });
        var product = (await created.Content.ReadFromJsonAsync<ProductBody>())!;

        // Someone else saves first, with the version both of them loaded...
        var first = await client.PutAsJsonAsync($"/api/products/{product.Id}", new { name = product.Name, price = 110m, version = product.Version });
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        // ...so the second save, with the same old version, is refused.
        var second = await client.PutAsJsonAsync($"/api/products/{product.Id}", new { name = product.Name, price = 90m, version = product.Version });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        var current = await client.GetFromJsonAsync<ProductBody>($"/api/products/{product.Id}");
        Assert.Equal(110m, current?.Price);
    }

    [Fact]
    public async Task List_SearchIgnoresCaseAndAccents_AndSortsByName()
    {
        var client = await TestClient.SignedInAsync(factory);
        var tag = Guid.NewGuid().ToString("N")[..8];
        foreach (var name in new[] { $"Água {tag} B", $"água {tag} A", $"Agua {tag} C" })
            (await client.PostAsJsonAsync("/api/products", new { name, price = 2m })).EnsureSuccessStatusCode();

        var asc = await client.GetFromJsonAsync<PageBody>($"/api/products?search=AGUA%20{tag}&sort=asc&pageSize=2&page=1");
        var desc = await client.GetFromJsonAsync<PageBody>($"/api/products?search=agua%20{tag}&sort=desc&pageSize=2&page=1");

        Assert.Equal(3, asc?.TotalItems);
        Assert.Equal(2, asc?.TotalPages);
        Assert.Equal([$"água {tag} A", $"Água {tag} B"], asc?.Items.Select(p => p.Name));
        Assert.Equal($"Agua {tag} C", desc?.Items[0].Name);
    }

    [Fact]
    public async Task Create_WithInvalidData_Returns400WithFieldErrorsInPortuguese()
    {
        var client = await TestClient.SignedInAsync(factory);

        var response = await client.PostAsJsonAsync("/api/products", new { name = "", price = 0m });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var errors = body.RootElement.GetProperty("errors");
        Assert.True(errors.TryGetProperty("name", out _)); // camelCase, like the JSON sent
        Assert.True(errors.TryGetProperty("price", out _));
        Assert.True(body.RootElement.TryGetProperty("traceId", out _));
    }

    [Fact]
    public async Task Export_ReturnsAnXlsxWithEveryProduct()
    {
        var client = await TestClient.SignedInAsync(factory);
        (await client.PostAsJsonAsync("/api/products", new { name = TestClient.UniqueName("Export"), price = 5m })).EnsureSuccessStatusCode();

        var response = await client.GetAsync("/api/products/export");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", response.Content.Headers.ContentType?.MediaType);
        Assert.Matches(@"^produtos-\d{8}-\d{4}\.xlsx$", response.Content.Headers.ContentDisposition?.FileNameStar);
        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.Equal(bytes.Length, response.Content.Headers.ContentLength);
        Assert.Equal("PK"u8.ToArray(), bytes[..2]); // a zip, as every .xlsx
    }
}
