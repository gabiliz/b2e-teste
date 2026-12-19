namespace B2e.Products.Application.Abstractions;

public interface IPasswordHasher
{
    /// <param name="password">Password typed by the user.</param>
    /// <param name="hash">
    /// Stored hash, or null when the user does not exist. The check still runs against a dummy
    /// hash and takes the same time, so response times do not reveal which usernames exist.
    /// </param>
    bool Verify(string password, string? hash);
}
