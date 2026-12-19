using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using B2e.Products.Api.Middleware;
using B2e.Products.Api.Security;
using B2e.Products.Api.Swagger;
using B2e.Products.Application;
using B2e.Products.Infrastructure;
using B2e.Products.Infrastructure.Persistence;
using B2e.Products.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// One JSON object per line outside development, ready for a log aggregator; scopes carry the RequestId.
builder.Logging.ClearProviders();
if (builder.Environment.IsDevelopment())
    builder.Logging.AddSimpleConsole(o => o.IncludeScopes = true);
else
    builder.Logging.AddJsonConsole(o => o.IncludeScopes = true);

builder.Services.AddApplication();
builder.Services.AddInfrastructure(config);

var jwt = config.GetSection(JwtSettings.Section).Get<JwtSettings>()
    ?? throw new InvalidOperationException("The Jwt section is not configured.");
jwt.Validate();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
        };
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                if (context.Request.Cookies.TryGetValue(SessionCookie.Name, out var token))
                    context.Token = token;
                return Task.CompletedTask;
            },
        };
    });
builder.Services.AddAuthorization();

const string FrontendCors = "Frontend";
var origins = config.GetSection("Cors:Origins").Get<string[]>() ?? [];
builder.Services.AddCors(options => options.AddPolicy(FrontendCors, policy => policy
    .WithOrigins(origins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials() // the session cookie
    .WithExposedHeaders("Content-Disposition", RequestLoggingMiddleware.HeaderName)));

// The .xlsx is already a zip, so only text/JSON responses get compressed.
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});
builder.Services.Configure<BrotliCompressionProviderOptions>(o => o.Level = CompressionLevel.Fastest);
builder.Services.Configure<GzipCompressionProviderOptions>(o => o.Level = CompressionLevel.Fastest);

builder.Services.AddLoginRateLimit(config);
builder.Services.AddHealthChecks().AddDbContextCheck<AppDbContext>("database", tags: ["ready"]);

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails(options =>
    options.CustomizeProblemDetails = context =>
        context.ProblemDetails.Extensions["traceId"] = context.HttpContext.TraceIdentifier);

builder.Services
    .AddControllers(options =>
    {
        var messages = options.ModelBindingMessageProvider;
        messages.SetValueIsInvalidAccessor(value => $"O valor '{value}' é inválido.");
        messages.SetAttemptedValueIsInvalidAccessor((value, field) => $"O valor '{value}' é inválido para {field}.");
        messages.SetValueMustBeANumberAccessor(field => $"O campo {field} deve ser um número.");
        messages.SetMissingRequestBodyRequiredValueAccessor(() => "O corpo da requisição é obrigatório.");
        messages.SetNonPropertyAttemptedValueIsInvalidAccessor(value => $"O valor '{value}' é inválido.");
        messages.SetUnknownValueIsInvalidAccessor(field => $"O valor informado é inválido para {field}.");
    })
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)))
    .ConfigureApiBehaviorOptions(options =>
    {
        // Same title in Portuguese and camelCase field names, matching the JSON body.
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState
                .Where(e => e.Value?.Errors.Count > 0)
                .ToDictionary(
                    e => JsonNamingPolicy.CamelCase.ConvertName(e.Key),
                    e => e.Value!.Errors.Select(x => x.ErrorMessage).ToArray());

            return new BadRequestObjectResult(new ValidationProblemDetails(errors)
            {
                Title = "Dados inválidos.",
                Status = StatusCodes.Status400BadRequest,
                Extensions = { ["traceId"] = context.HttpContext.TraceIdentifier },
            })
            { ContentTypes = { "application/problem+json" } };
        };
    });

builder.Services.AddSwaggerDocs();

var app = builder.Build();

app.UseMiddleware<RequestLoggingMiddleware>();
app.UseExceptionHandler();
app.UseResponseCompression();

if (config.GetValue("Swagger:Enabled", app.Environment.IsDevelopment()))
    app.UseSwaggerDocs();

app.UseCors(FrontendCors);
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();

// live: the process answers (a failure means restart it). ready: it can reach the database
// (a failure means stop sending it traffic, without restarting).
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") });

app.Run();

/// <summary>Exposes the entry point to WebApplicationFactory in the integration tests.</summary>
public partial class Program;
