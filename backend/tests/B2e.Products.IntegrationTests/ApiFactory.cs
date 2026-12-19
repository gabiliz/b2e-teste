using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Testcontainers.MsSql;

namespace B2e.Products.IntegrationTests;

/// <summary>
/// The real API (every middleware, EF Core, SQL Server) in memory, against a throwaway SQL Server
/// container built by the same scripts in database/ that a developer runs. One container for all tests.
/// </summary>
public sealed partial class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    // Same login and password as database/03_create_login_api.sql: the API runs with its least-privilege user.
    private const string ApiLogin = "User Id=b2e_api;Password=B2e@Api123";

    // Same image as docker-compose.yml.
    private readonly MsSqlContainer _sql = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest").Build();

    /// <summary>Connection with the sa login, for checks the API itself is not allowed to do.</summary>
    public string AdminConnectionString => new SqlConnectionStringBuilder(_sql.GetConnectionString()) { InitialCatalog = "B2eProdutos" }.ConnectionString;

    /// <summary>Overridden by tests that need a tighter login limit.</summary>
    public int LoginPermitsPerMinute { get; init; } = 1000;

    public async Task InitializeAsync()
    {
        await _sql.StartAsync();
        await RunDatabaseScriptsAsync();
    }

    Task IAsyncLifetime.DisposeAsync() => DisposeAsync().AsTask();

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await _sql.DisposeAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var server = new SqlConnectionStringBuilder(_sql.GetConnectionString()).DataSource;
        builder.UseSetting("ConnectionStrings:DefaultConnection",
            $"Server={server};Database=B2eProdutos;{ApiLogin};TrustServerCertificate=True");
        builder.UseSetting("LoginRateLimit:PermitsPerMinute", LoginPermitsPerMinute.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    /// <summary>Runs database/01 to 04 (database, tables, API login, test user). No seed: each test creates its data.</summary>
    private async Task RunDatabaseScriptsAsync()
    {
        var folder = Path.Combine(FindRepositoryRoot(), "database");
        string[] scripts = ["01_create_database.sql", "02_create_tables.sql", "03_create_login_api.sql", "04_insert_user.sql"];

        await using var connection = new SqlConnection(_sql.GetConnectionString());
        await connection.OpenAsync();
        foreach (var script in scripts)
        {
            var sql = await File.ReadAllTextAsync(Path.Combine(folder, script));
            // GO is a client-side batch separator (sqlcmd/SSMS), not T-SQL: each batch goes on its own.
            foreach (var batch in GoSeparator().Split(sql).Where(b => !string.IsNullOrWhiteSpace(b)))
            {
                await using var command = new SqlCommand(batch, connection);
                await command.ExecuteNonQueryAsync();
            }
        }
    }

    private static string FindRepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !Directory.Exists(Path.Combine(directory.FullName, "database")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new DirectoryNotFoundException("database/ folder not found above the test output.");
    }

    [GeneratedRegex(@"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)]
    private static partial Regex GoSeparator();
}

[CollectionDefinition(Name)]
public sealed class ApiTestGroup : ICollectionFixture<ApiFactory>
{
    public const string Name = "API with SQL Server";
}
