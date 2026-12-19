namespace B2e.Products.Domain.Exceptions;

/// <summary>The record was changed or deleted after the user read it. Mapped to HTTP 409.</summary>
public class ConcurrencyConflictException(string message) : Exception(message);
