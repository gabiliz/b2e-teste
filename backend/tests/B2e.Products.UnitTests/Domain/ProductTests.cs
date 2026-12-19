using System.Globalization;
using B2e.Products.Domain.Entities;

namespace B2e.Products.UnitTests.Domain;

public class ProductTests
{
    private static decimal D(string value) => decimal.Parse(value, CultureInfo.InvariantCulture);

    [Fact]
    public void Constructor_TrimsTheName()
    {
        Assert.Equal("Caneca", new Product("  Caneca  ", 10m).Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Constructor_WithoutName_Throws(string? name)
    {
        Assert.Throws<ArgumentException>(() => new Product(name!, 10m));
    }

    [Theory]
    [InlineData("-0.01")]
    [InlineData("0")]
    [InlineData("0.004")] // rounds to 0.00
    public void Constructor_WithZeroOrNegativePrice_Throws(string price)
    {
        Assert.Throws<ArgumentException>(() => new Product("Caneca", D(price)));
    }

    [Fact]
    public void Constructor_SmallestPositivePrice_IsAllowed()
    {
        Assert.Equal(0.01m, new Product("Bala", 0.005m).Price);
    }

    [Fact]
    public void Constructor_NameLongerThan150_Throws()
    {
        Assert.Throws<ArgumentException>(() => new Product(new string('a', 151), 10m));
    }

    [Fact]
    public void Constructor_NameWith150AfterTrimming_IsAllowed()
    {
        Assert.Equal(150, new Product("  " + new string('a', 150) + "  ", 10m).Name.Length);
    }

    [Theory]
    [InlineData("79.999", "80.00")]
    [InlineData("10.005", "10.01")]
    [InlineData("10.004", "10.00")]
    public void Constructor_RoundsPriceToTwoDecimals_LikeTheDatabase(string input, string expected)
    {
        Assert.Equal(D(expected), new Product("Caneca", D(input)).Price);
    }

    [Fact]
    public void Update_ChangesNameAndPrice()
    {
        var product = new Product("Caneca", 10m);

        product.Update("Caneca térmica", 25.5m);

        Assert.Equal("Caneca térmica", product.Name);
        Assert.Equal(25.5m, product.Price);
    }

    [Fact]
    public void Update_WithInvalidData_LeavesTheProductUnchanged()
    {
        var product = new Product("Caneca", 10m);

        Assert.Throws<ArgumentException>(() => product.Update("Outro nome", 0m));
        Assert.Equal("Caneca", product.Name);
        Assert.Equal(10m, product.Price);
    }
}
