using B2e.Products.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace B2e.Products.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IProductService, ProductService>();
        return services;
    }
}
