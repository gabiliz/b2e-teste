using B2e.Products.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace B2e.Products.Infrastructure.Persistence.Configurations;

/// <summary>Table and column names follow the specification (Portuguese).</summary>
public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("Produto");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.Id).HasColumnName("IdProduto");
        builder.Property(p => p.Name).HasColumnName("Nome").HasMaxLength(Product.NameMaxLength).IsRequired();
        builder.Property(p => p.Price).HasColumnName("Valor").HasPrecision(18, 2);
        builder.Property(p => p.CreatedAt)
            .HasColumnName("DataInclusao")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd()
            .HasConversion(Converters.UtcDateTime);

        // Used as the concurrency token in every UPDATE and DELETE.
        builder.Property(p => p.Version).HasColumnName("Versao").IsRowVersion();
    }
}
