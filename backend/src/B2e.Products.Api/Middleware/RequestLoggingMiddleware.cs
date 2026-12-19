using System.Diagnostics;
using System.Text.RegularExpressions;

namespace B2e.Products.Api.Middleware;

/// <summary>
/// Gives every request a correlation id (the caller's X-Correlation-Id, or a new one), returns it in the
/// response, adds it to every log line of the request and logs one line per request with status and duration.
/// The same id is the "traceId" of error responses, so a user's error can be found in the logs.
/// </summary>
public sealed partial class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    public const string HeaderName = "X-Correlation-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var incoming = context.Request.Headers[HeaderName].ToString();
        var correlationId = ValidCorrelationId().IsMatch(incoming) ? incoming : Guid.NewGuid().ToString("N");
        context.TraceIdentifier = correlationId;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[HeaderName] = correlationId;
            context.Response.Headers.XContentTypeOptions = "nosniff";
            return Task.CompletedTask;
        });

        using var scope = CorrelationScope(logger, correlationId);
        var stopwatch = Stopwatch.StartNew();
        try
        {
            await next(context);
        }
        finally
        {
            LogRequest(logger, context.Request.Method, context.Request.Path.Value, context.Response.StatusCode,
                stopwatch.ElapsedMilliseconds);
        }
    }

    private static readonly Func<ILogger, string, IDisposable?> CorrelationScope =
        LoggerMessage.DefineScope<string>("CorrelationId:{CorrelationId}");

    // Source-generated logging: no boxing or template parsing on each request.
    [LoggerMessage(Level = LogLevel.Information, Message = "HTTP {Method} {Path} responded {StatusCode} in {ElapsedMs} ms")]
    private static partial void LogRequest(ILogger logger, string method, string? path, int statusCode, long elapsedMs);

    // Only short, safe ids are echoed back, so a caller cannot inject anything into logs or headers.
    [GeneratedRegex("^[A-Za-z0-9._-]{1,64}$")]
    private static partial Regex ValidCorrelationId();
}
