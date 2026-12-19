using System.ComponentModel.DataAnnotations;

namespace B2e.Products.Application.Dtos;

/// <summary>A catalog product.</summary>
public record ProductDto
{
    /// <summary>Product identifier.</summary>
    /// <example>42</example>
    public required int Id { get; init; }

    /// <summary>Product name (1 to 150 characters).</summary>
    /// <example>Teclado mecânico</example>
    public required string Name { get; init; }

    /// <summary>Price in BRL, always with two decimal places.</summary>
    /// <example>349.90</example>
    public required decimal Price { get; init; }

    /// <summary>When the product was created (UTC, ISO 8601).</summary>
    /// <example>2026-12-18T20:45:00Z</example>
    public required DateTime CreatedAt { get; init; }

    /// <summary>
    /// Row version (base64). Send it back on <c>PUT</c>: if someone else changed the product
    /// in the meantime, the API answers 409 instead of overwriting their change.
    /// </summary>
    /// <example>AAAAAAAAB9E=</example>
    public required byte[] Version { get; init; }
}

/// <summary>Data for a new product.</summary>
public record CreateProductRequest
{
    /// <summary>Product name (1 to 150 characters, trimmed).</summary>
    /// <example>Teclado mecânico</example>
    [Required(ErrorMessage = "Informe o nome do produto.")]
    [StringLength(150, ErrorMessage = "O nome pode ter no máximo 150 caracteres.")]
    public string Name { get; init; } = default!;

    /// <summary>Price in BRL, greater than zero. Rounded to two decimal places.</summary>
    /// <example>349.90</example>
    [Range(0.01, 9_999_999_999_999_999.99, ErrorMessage = "O valor deve ser maior que zero.")]
    public decimal Price { get; init; }
}

/// <summary>New data for an existing product, plus the version being edited.</summary>
public record UpdateProductRequest
{
    /// <summary>Product name (1 to 150 characters, trimmed).</summary>
    /// <example>Teclado mecânico RGB</example>
    [Required(ErrorMessage = "Informe o nome do produto.")]
    [StringLength(150, ErrorMessage = "O nome pode ter no máximo 150 caracteres.")]
    public string Name { get; init; } = default!;

    /// <summary>Price in BRL, greater than zero. Rounded to two decimal places.</summary>
    /// <example>399.90</example>
    [Range(0.01, 9_999_999_999_999_999.99, ErrorMessage = "O valor deve ser maior que zero.")]
    public decimal Price { get; init; }

    /// <summary>The <c>version</c> received when the product was loaded.</summary>
    /// <example>AAAAAAAAB9E=</example>
    [Required(ErrorMessage = "Informe a versão do produto que está sendo editada.")]
    public byte[] Version { get; init; } = default!;
}

/// <summary>One page of results plus what the client needs to render pagination.</summary>
public record PagedResult<T>
{
    /// <summary>Items of the current page.</summary>
    public required IReadOnlyList<T> Items { get; init; }

    /// <summary>Current page, starting at 1.</summary>
    /// <example>1</example>
    public required int Page { get; init; }

    /// <summary>Items per page.</summary>
    /// <example>10</example>
    public required int PageSize { get; init; }

    /// <summary>Items matching the search, across all pages.</summary>
    /// <example>10011</example>
    public required int TotalItems { get; init; }

    /// <summary>Number of pages (0 when there are no items).</summary>
    /// <example>1002</example>
    public required int TotalPages { get; init; }
}

/// <summary>Sort direction by product name.</summary>
public enum SortDirection
{
    Asc,
    Desc,
}
