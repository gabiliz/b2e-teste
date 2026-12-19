namespace B2e.Products.Domain.Entities;

public class Product
{
    public const int NameMaxLength = 150;

    public int Id { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public decimal Price { get; private set; }

    /// <summary>Stored in UTC; each client converts it to the viewer's time zone.</summary>
    public DateTime CreatedAt { get; private set; }

    /// <summary>SQL Server rowversion, used for optimistic concurrency.</summary>
    public byte[] Version { get; private set; } = [];

    private Product() { }

    public Product(string name, decimal price)
    {
        Update(name, price);
    }

    public void Update(string name, decimal price)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("O nome do produto é obrigatório.", nameof(name));

        var trimmedName = name.Trim();
        if (trimmedName.Length > NameMaxLength)
            throw new ArgumentException($"O nome pode ter no máximo {NameMaxLength} caracteres.", nameof(name));

        // Round before validating so the in-memory value matches DECIMAL(18,2):
        // 0.004 becomes 0.00 and is rejected instead of being saved as zero.
        var roundedPrice = decimal.Round(price, 2, MidpointRounding.AwayFromZero);
        if (roundedPrice <= 0)
            throw new ArgumentException("O valor do produto deve ser maior que zero.", nameof(price));

        Name = trimmedName;
        Price = roundedPrice;
    }
}
