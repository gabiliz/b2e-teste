using B2e.Products.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace B2e.Products.Infrastructure.Persistence.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Usuario");
        builder.HasKey(u => u.Id);

        builder.Property(u => u.Id).HasColumnName("IdUsuario");
        builder.Property(u => u.Username).HasColumnName("Login").HasMaxLength(50).IsRequired();
        builder.HasIndex(u => u.Username).IsUnique();
        builder.Property(u => u.PasswordHash).HasColumnName("Senha").HasMaxLength(100).IsRequired();
        builder.Property(u => u.CreatedAt)
            .HasColumnName("DataInclusao")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd()
            .HasConversion(Converters.UtcDateTime);
    }
}
