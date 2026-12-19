using B2e.Products.Infrastructure.Security;

namespace B2e.Products.UnitTests.Infrastructure;

public class JwtSettingsTests
{
    private static JwtSettings Valid() => new()
    {
        Key = new string('k', JwtSettings.MinKeyBytes),
        Issuer = "B2e.Products.Api",
        Audience = "B2e.Products.Web",
        ExpirationMinutes = 60,
    };

    [Fact]
    public void Validate_WithStrongKey_Passes()
    {
        Valid().Validate();
    }

    [Theory]
    [InlineData("")]
    [InlineData("short-key")]
    public void Validate_WithWeakOrMissingKey_Throws(string key)
    {
        var settings = Valid();
        settings.Key = key;

        Assert.Throws<InvalidOperationException>(settings.Validate);
    }

    [Fact]
    public void Validate_WithoutIssuer_Throws()
    {
        var settings = Valid();
        settings.Issuer = "";

        Assert.Throws<InvalidOperationException>(settings.Validate);
    }
}
