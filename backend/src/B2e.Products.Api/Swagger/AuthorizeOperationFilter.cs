using Microsoft.AspNetCore.Authorization;
using Microsoft.OpenApi.Models;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace B2e.Products.Api.Swagger;

/// <summary>Shows the lock and the 401 response only on endpoints that require a session.</summary>
public class AuthorizeOperationFilter : IOperationFilter
{
    public const string SchemeId = "SessionCookie";

    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        var metadata = context.ApiDescription.ActionDescriptor.EndpointMetadata;
        if (!metadata.OfType<IAuthorizeData>().Any() || metadata.OfType<IAllowAnonymous>().Any())
            return;

        operation.Security.Add(new OpenApiSecurityRequirement
        {
            [new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = SchemeId } }] = [],
        });
        operation.Responses.TryAdd("401", new OpenApiResponse { Description = "No session, or it expired." });
    }
}
