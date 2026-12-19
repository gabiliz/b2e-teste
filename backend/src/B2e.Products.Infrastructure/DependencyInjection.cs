using B2e.Products.Application.Abstractions;
using B2e.Products.Domain.Repositories;
using B2e.Products.Infrastructure.Export;
using B2e.Products.Infrastructure.Persistence;
using B2e.Products.Infrastructure.Persistence.Repositories;
using B2e.Products.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace B2e.Products.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");

        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));

        services.AddScoped<IProductRepository, ProductRepository>();
        services.AddScoped<IUserRepository, UserRepository>();

        services.Configure<JwtSettings>(configuration.GetSection(JwtSettings.Section));
        services.AddSingleton<IPasswordHasher, BCryptPasswordHasher>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        services.AddSingleton(TimeZoneLoader.Load(configuration["Export:TimeZone"]));
        services.AddSingleton<IExcelExporter, XlsxStreamingExporter>();

        return services;
    }
}
