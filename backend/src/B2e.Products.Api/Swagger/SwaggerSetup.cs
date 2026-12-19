using System.Reflection;
using B2e.Products.Api.Security;
using B2e.Products.Application.Dtos;
using Microsoft.OpenApi.Models;

namespace B2e.Products.Api.Swagger;

public static class SwaggerSetup
{
    private const string Description = """
        REST API for the B2E product catalog: login, product CRUD with pagination, sorting and
        search, and Excel export.

        **How to use**
        1. Call `POST /api/auth/login` with `admin` / `Admin@123` (test user from the database script).
        2. The response sets the httpOnly session cookie; this page sends it automatically on the next calls.
        3. Call the product endpoints. `POST /api/auth/logout` ends the session.

        **Errors** follow RFC 7807 (`application/problem+json`). The `title` field holds a message
        in Portuguese, ready to show to the user; validation errors (400) also list each field in `errors`.
        Every response carries an `X-Correlation-Id` header (send your own to propagate it), which is also the `traceId` of error bodies and
        appears in every log line of that request.

        **Concurrency**: `PUT /api/products/{id}` requires the `version` returned when the product
        was loaded and answers 409 if it changed in the meantime.

        **Dates** are UTC (ISO 8601, ending in `Z`).
        **Health checks**: `GET /health/live` (process up) and `GET /health/ready` (database reachable).
        """;

    public static IServiceCollection AddSwaggerDocs(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(c =>
        {
            c.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "B2E Products API",
                Version = "v1",
                Description = Description,
            });

            IncludeXmlComments(c, Assembly.GetExecutingAssembly());
            IncludeXmlComments(c, typeof(ProductDto).Assembly);
            c.SupportNonNullableReferenceTypes();

            c.AddSecurityDefinition(AuthorizeOperationFilter.SchemeId, new OpenApiSecurityScheme
            {
                Name = SessionCookie.Name,
                Type = SecuritySchemeType.ApiKey,
                In = ParameterLocation.Cookie,
                Description = "httpOnly session cookie set by POST /api/auth/login. The browser sends it automatically.",
            });
            c.OperationFilter<AuthorizeOperationFilter>();
        });
        return services;
    }

    public static WebApplication UseSwaggerDocs(this WebApplication app)
    {
        app.UseSwagger();
        app.UseSwaggerUI(ui =>
        {
            ui.DocumentTitle = "B2E Products API";
            ui.SwaggerEndpoint("/swagger/v1/swagger.json", "B2E Products API v1");
            ui.DisplayRequestDuration();
        });
        return app;
    }

    private static void IncludeXmlComments(Swashbuckle.AspNetCore.SwaggerGen.SwaggerGenOptions c, Assembly assembly)
    {
        var path = Path.Combine(AppContext.BaseDirectory, $"{assembly.GetName().Name}.xml");
        if (File.Exists(path)) c.IncludeXmlComments(path, includeControllerXmlComments: true);
    }
}
