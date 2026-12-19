using System.Diagnostics;
using System.Text.RegularExpressions;
using B2e.Products.Infrastructure.Security;
using Microsoft.Extensions.Logging.Abstractions;

namespace B2e.Products.UnitTests.Infrastructure;

public class BCryptPasswordHasherTests
{
    private readonly BCryptPasswordHasher _hasher = new(NullLogger<BCryptPasswordHasher>.Instance);

    /// <summary>Reads database/04_insert_user.sql, so changing the hash without the documented password breaks the build.</summary>
    [Fact]
    public void SqlScriptHash_MatchesTheDocumentedTestPassword()
    {
        var hash = ReadSqlScriptHash();

        Assert.True(_hasher.Verify("Admin@123", hash));
        Assert.False(_hasher.Verify("admin@123", hash));
    }

    [Fact]
    public void InvalidHash_ReturnsFalseInsteadOfThrowing()
    {
        Assert.False(_hasher.Verify("Admin@123", "not-a-bcrypt-hash"));
    }

    [Fact]
    public void UnknownUser_ReturnsFalseAfterDoingTheBCryptWork()
    {
        var stopwatch = Stopwatch.StartNew();
        Assert.False(_hasher.Verify("Admin@123", hash: null));

        Assert.True(stopwatch.ElapsedMilliseconds >= 10, $"Took only {stopwatch.ElapsedMilliseconds} ms");
    }

    private static string ReadSqlScriptHash()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "database")))
            dir = dir.Parent;

        Assert.NotNull(dir);
        var script = File.ReadAllText(Path.Combine(dir.FullName, "database", "04_insert_user.sql"));
        return Regex.Match(script, @"\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}").Value;
    }
}
