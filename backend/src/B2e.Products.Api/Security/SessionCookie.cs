namespace B2e.Products.Api.Security;

/// <summary>
/// The JWT lives in an httpOnly cookie, so page scripts (and an XSS) cannot read it.
/// SameSite=Strict keeps other sites from sending it (CSRF); CORS only allows the front's origin.
/// </summary>
public static class SessionCookie
{
    public const string Name = "b2e_session";
    private const string Path = "/api";

    public static void Append(HttpResponse response, string token, DateTime expiresAt) =>
        response.Cookies.Append(Name, token, Options(response.HttpContext.Request, expiresAt));

    public static void Delete(HttpResponse response) =>
        response.Cookies.Delete(Name, Options(response.HttpContext.Request, expiresAt: null));

    // Secure follows the request scheme: always on behind HTTPS (or a proxy with forwarded headers),
    // off only for plain-HTTP local runs.
    private static CookieOptions Options(HttpRequest request, DateTime? expiresAt) => new()
    {
        HttpOnly = true,
        Secure = request.IsHttps,
        SameSite = SameSiteMode.Strict,
        Path = Path,
        Expires = expiresAt,
        IsEssential = true,
    };
}
