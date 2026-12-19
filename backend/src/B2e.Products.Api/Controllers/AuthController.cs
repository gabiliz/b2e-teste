using System.Security.Claims;
using B2e.Products.Api.Security;
using B2e.Products.Application.Dtos;
using B2e.Products.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace B2e.Products.Api.Controllers;

/// <summary>Authentication with an httpOnly session cookie.</summary>
[ApiController]
[Route("api/auth")]
[Tags("Auth")]
public class AuthController(IAuthService authService) : ControllerBase
{
    private const string ProblemJson = "application/problem+json";

    /// <summary>Signs in and starts a session.</summary>
    /// <remarks>
    /// On success the JWT is stored in the <c>b2e_session</c> cookie (<c>HttpOnly</c>, <c>SameSite=Strict</c>,
    /// <c>Secure</c> over HTTPS). The browser sends it automatically on the next calls, including the ones
    /// made from this page, so no token has to be copied. Browser clients must use <c>credentials: "include"</c>.
    ///
    /// The test user is created by <c>database/04_insert_user.sql</c>: <c>admin</c> / <c>Admin@123</c>.
    ///
    /// Unknown username and wrong password return the same 401, in the same time, so the
    /// response does not reveal which usernames exist. Each IP is limited to a few attempts
    /// per minute (<c>LoginRateLimit:PermitsPerMinute</c>); after that the API answers 429
    /// with a <c>Retry-After</c> header.
    /// </remarks>
    /// <response code="200">Valid credentials. The response sets the session cookie.</response>
    /// <response code="400">Username or password missing.</response>
    /// <response code="401">Wrong username or password.</response>
    /// <response code="429">Too many attempts from this IP. Wait the seconds in <c>Retry-After</c>.</response>
    [HttpPost("login")]
    [Consumes("application/json")]
    [EnableRateLimiting(LoginRateLimit.Policy)]
    [ProducesResponseType<SessionResponse>(StatusCodes.Status200OK, "application/json")]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests, ProblemJson)]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken ct)
    {
        var result = await authService.LoginAsync(request, ct);
        if (result is null)
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Login ou senha inválidos.");

        SessionCookie.Append(Response, result.Token, result.ExpiresAt);
        return Ok(new SessionResponse { Username = result.Username, ExpiresAt = result.ExpiresAt });
    }

    /// <summary>Returns the signed-in user, or 401 when there is no valid session.</summary>
    /// <remarks>The web app calls it on load to know whether the session cookie is still valid.</remarks>
    /// <response code="200">There is a valid session.</response>
    /// <response code="401">No session, or it expired.</response>
    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<SessionResponse>(StatusCodes.Status200OK, "application/json")]
    public IActionResult Me()
    {
        var expiresAt = long.TryParse(User.FindFirstValue("exp"), out var seconds)
            ? DateTimeOffset.FromUnixTimeSeconds(seconds).UtcDateTime
            : DateTime.UtcNow;
        return Ok(new SessionResponse { Username = User.Identity?.Name ?? string.Empty, ExpiresAt = expiresAt });
    }

    /// <summary>Ends the session by removing the cookie.</summary>
    /// <remarks>
    /// The cookie is httpOnly, so only the API can remove it. The JWT itself stays valid until it
    /// expires; revocation would need a server-side deny list (see docs/ARQUITETURA.md).
    /// </remarks>
    /// <response code="204">Session cookie removed.</response>
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public IActionResult Logout()
    {
        SessionCookie.Delete(Response);
        return NoContent();
    }
}
