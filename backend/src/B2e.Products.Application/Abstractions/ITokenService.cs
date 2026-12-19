using B2e.Products.Domain.Entities;

namespace B2e.Products.Application.Abstractions;

public interface ITokenService
{
    (string Token, DateTime ExpiresAt) Generate(User user);
}
