using B2e.Products.Application.Dtos;
using B2e.Products.Application.Services;
using B2e.Products.Domain.Entities;
using B2e.Products.UnitTests.Fakes;

namespace B2e.Products.UnitTests.Application;

public class AuthServiceTests
{
    private readonly FakePasswordHasher _hasher = new();
    private readonly AuthService _service;

    public AuthServiceTests() => _service = new AuthService(
        new FakeUserRepository(new User("admin", FakePasswordHasher.Hash("Admin@123"))),
        _hasher,
        new FakeTokenService());

    private static LoginRequest Login(string username, string password) => new() { Username = username, Password = password };

    [Fact]
    public async Task Login_WithValidCredentials_ReturnsToken()
    {
        var response = await _service.LoginAsync(Login("admin", "Admin@123"), default);

        Assert.NotNull(response);
        Assert.Equal("token-for-admin", response.Token);
        Assert.Equal("admin", response.Username);
    }

    [Fact]
    public async Task Login_IgnoresSurroundingSpacesInUsername()
    {
        Assert.NotNull(await _service.LoginAsync(Login("  admin ", "Admin@123"), default));
    }

    [Fact]
    public async Task Login_WithWrongPassword_ReturnsNull()
    {
        Assert.Null(await _service.LoginAsync(Login("admin", "wrong"), default));
    }

    [Fact]
    public async Task Login_WithUnknownUser_ReturnsNull()
    {
        Assert.Null(await _service.LoginAsync(Login("someone", "Admin@123"), default));
    }

    [Fact]
    public async Task Login_WithUnknownUser_StillVerifiesThePassword()
    {
        // Otherwise an unknown user would answer faster and reveal which usernames exist.
        await _service.LoginAsync(Login("someone", "anything"), default);

        Assert.Equal(1, _hasher.VerifyCount);
    }
}
