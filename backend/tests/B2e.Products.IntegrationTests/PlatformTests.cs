using System.Net;
using System.Net.Http.Json;
using Microsoft.Data.SqlClient;

namespace B2e.Products.IntegrationTests;

[Collection(ApiTestGroup.Name)]
public class PlatformTests(ApiFactory factory)
{
    [Theory]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    public async Task HealthChecks_AreHealthy(string path)
    {
        var response = await factory.CreateClient().GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task CorrelationId_IsEchoed_AndIsTheTraceIdOfErrors()
    {
        var client = await TestClient.SignedInAsync(factory);
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/products/999999");
        request.Headers.Add("X-Correlation-Id", "teste-123");

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("teste-123", Assert.Single(response.Headers.GetValues("X-Correlation-Id")));
        Assert.Contains("\"traceId\":\"teste-123\"", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ApiDatabaseLogin_CanReadAndWrite_ButCannotDropTables()
    {
        var api = new SqlConnectionStringBuilder(factory.AdminConnectionString) { UserID = "b2e_api", Password = "B2e@Api123" };
        await using var connection = new SqlConnection(api.ConnectionString);
        await connection.OpenAsync();

        await using var drop = new SqlCommand("DROP TABLE dbo.Produto", connection);
        var error = await Assert.ThrowsAsync<SqlException>(() => drop.ExecuteNonQueryAsync());

        Assert.Contains("permission", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Price_ZeroIsRejectedByTheDatabaseToo()
    {
        await using var connection = new SqlConnection(factory.AdminConnectionString);
        await connection.OpenAsync();

        await using var insert = new SqlCommand("INSERT INTO dbo.Produto (Nome, Valor) VALUES (N'Sem valor', 0)", connection);
        var error = await Assert.ThrowsAsync<SqlException>(() => insert.ExecuteNonQueryAsync());

        Assert.Contains("CK_Produto_Valor", error.Message, StringComparison.Ordinal);
    }
}

public class LoginRateLimitTests
{
    [Fact]
    public async Task Login_AfterTheLimit_Returns429WithRetryAfter()
    {
        // Its own API and database: the tight limit must not affect the other tests.
        await using var factory = new ApiFactory { LoginPermitsPerMinute = 2 };
        await factory.InitializeAsync();
        var client = factory.CreateClient();
        var wrong = new { username = TestClient.Username, password = "errada" };

        await client.PostAsJsonAsync("/api/auth/login", wrong);
        await client.PostAsJsonAsync("/api/auth/login", wrong);
        var third = await client.PostAsJsonAsync("/api/auth/login", wrong);

        Assert.Equal(HttpStatusCode.TooManyRequests, third.StatusCode);
        Assert.True(third.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        Assert.Contains("Muitas tentativas de login", await third.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }
}
