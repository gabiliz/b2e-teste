using System.Net.Http.Json;

namespace B2e.Products.IntegrationTests;

internal static class TestClient
{
    public const string Username = "admin";
    public const string Password = "Admin@123";

    /// <summary>A client that keeps cookies, already signed in with the test user from database/04_insert_user.sql.</summary>
    public static async Task<HttpClient> SignedInAsync(ApiFactory factory)
    {
        var client = factory.CreateClient(); // handles cookies like a browser
        var response = await client.PostAsJsonAsync("/api/auth/login", new { username = Username, password = Password });
        response.EnsureSuccessStatusCode();
        return client;
    }

    /// <summary>Unique per call, so tests never depend on each other's data.</summary>
    public static string UniqueName(string prefix) => $"{prefix} {Guid.NewGuid():N}"[..Math.Min(prefix.Length + 13, 150)];
}
