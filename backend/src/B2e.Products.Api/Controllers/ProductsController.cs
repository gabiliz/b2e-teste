using B2e.Products.Application.Dtos;
using B2e.Products.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace B2e.Products.Api.Controllers;

/// <summary>Product catalog. Every endpoint requires the session started by the login.</summary>
[ApiController]
[Route("api/products")]
[Authorize]
[Tags("Products")]
public class ProductsController(IProductService productService) : ControllerBase
{
    private const string XlsxMimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private const string ProblemJson = "application/problem+json";

    /// <summary>Lists products with pagination, sorting by name and optional search.</summary>
    /// <remarks>
    /// Pagination and sorting run in the database (<c>OFFSET/FETCH</c>), so only the requested
    /// page travels over the network. Out-of-range values are normalized instead of rejected:
    /// <c>page</c> below 1 becomes 1 and <c>pageSize</c> is kept between 1 and 100.
    /// </remarks>
    /// <param name="search">Part of the name. Ignores case and accents ("agua" finds "Garrafa de água").</param>
    /// <param name="page">Page number, starting at 1.</param>
    /// <param name="pageSize">Items per page, from 1 to 100.</param>
    /// <param name="sort">Sort direction by name.</param>
    /// <param name="ct">Cancelled when the client gives up on the request.</param>
    /// <response code="200">The requested page (may be empty).</response>
    /// <response code="401">No session, or it expired.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<ProductDto>>(StatusCodes.Status200OK, "application/json")]
    public async Task<IActionResult> List(
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] SortDirection sort = SortDirection.Asc,
        CancellationToken ct = default)
    {
        return Ok(await productService.ListAsync(search, page, pageSize, sort, ct));
    }

    /// <summary>Gets one product, with its current version.</summary>
    /// <remarks>Used to reload a product after a 409 on update.</remarks>
    /// <param name="id">Product identifier.</param>
    /// <param name="ct">Cancelled when the client gives up on the request.</param>
    /// <response code="200">The product.</response>
    /// <response code="401">No session, or it expired.</response>
    /// <response code="404">The product does not exist (it may have been deleted).</response>
    [HttpGet("{id:int}")]
    [ProducesResponseType<ProductDto>(StatusCodes.Status200OK, "application/json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, ProblemJson)]
    public async Task<IActionResult> Get(int id, CancellationToken ct)
    {
        var product = await productService.GetAsync(id, ct);
        return product is null ? ProductNotFound() : Ok(product);
    }

    /// <summary>Creates a product.</summary>
    /// <remarks>
    /// The name is trimmed and the price is rounded to two decimal places. The creation date
    /// is set by the database, in UTC.
    /// </remarks>
    /// <param name="request">Name and price.</param>
    /// <param name="ct">Cancelled when the client gives up on the request.</param>
    /// <response code="201">Created. The <c>Location</c> header points to the new product.</response>
    /// <response code="400">Invalid data: empty name, name over 150 characters, or price not greater than zero.</response>
    /// <response code="401">No session, or it expired.</response>
    [HttpPost]
    [Consumes("application/json")]
    [ProducesResponseType<ProductDto>(StatusCodes.Status201Created, "application/json")]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, ProblemJson)]
    public async Task<IActionResult> Create(CreateProductRequest request, CancellationToken ct)
    {
        var created = await productService.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    /// <summary>Updates the name and price of a product.</summary>
    /// <remarks>
    /// Optimistic concurrency: send the <c>version</c> you received when loading the product.
    /// If someone else changed or deleted it in the meantime, the API answers **409** instead of
    /// silently overwriting their change; reload the product (<c>GET /api/products/{id}</c>) and try again.
    ///
    /// The response carries the new <c>version</c>, so the product can be edited again without reloading.
    /// </remarks>
    /// <param name="id">Product identifier.</param>
    /// <param name="request">New name and price, plus the version being edited.</param>
    /// <param name="ct">Cancelled when the client gives up on the request.</param>
    /// <response code="200">Updated product, with the new version.</response>
    /// <response code="400">Invalid data or missing version.</response>
    /// <response code="401">No session, or it expired.</response>
    /// <response code="404">The product does not exist.</response>
    /// <response code="409">The product was changed or deleted by someone else after it was loaded.</response>
    [HttpPut("{id:int}")]
    [Consumes("application/json")]
    [ProducesResponseType<ProductDto>(StatusCodes.Status200OK, "application/json")]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, ProblemJson)]
    public async Task<IActionResult> Update(int id, UpdateProductRequest request, CancellationToken ct)
    {
        var updated = await productService.UpdateAsync(id, request, ct);
        return updated is null ? ProductNotFound() : Ok(updated);
    }

    /// <summary>Deletes a product.</summary>
    /// <param name="id">Product identifier.</param>
    /// <param name="ct">Cancelled when the client gives up on the request.</param>
    /// <response code="204">Deleted.</response>
    /// <response code="401">No session, or it expired.</response>
    /// <response code="404">The product does not exist (it may have been deleted already).</response>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, ProblemJson)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct) =>
        await productService.DeleteAsync(id, ct) ? NoContent() : ProductNotFound();

    /// <summary>Downloads an Excel file (.xlsx) with every product.</summary>
    /// <remarks>
    /// Includes all products, ordered by name, not just one page. The file is streamed from the
    /// database to a temporary file, so API memory stays flat with thousands of products, and
    /// the response carries <c>Content-Length</c> for download progress. Dates are written in
    /// the time zone set in <c>Export:TimeZone</c> (default: America/Sao_Paulo).
    /// The file name comes in <c>Content-Disposition</c>, e.g. <c>produtos-20261218-2045.xlsx</c>.
    /// </remarks>
    /// <param name="timeZone">Injected export time zone.</param>
    /// <param name="ct">Cancelled when the client gives up on the download.</param>
    /// <response code="200">The .xlsx file.</response>
    /// <response code="401">No session, or it expired.</response>
    [HttpGet("export")]
    [ProducesResponseType(typeof(FileStreamResult), StatusCodes.Status200OK, XlsxMimeType)]
    public async Task<IActionResult> Export([FromServices] TimeZoneInfo timeZone, CancellationToken ct)
    {
        // One temporary file, written and then read back. DeleteOnClose makes the OS remove it as soon as
        // the stream is disposed: by ASP.NET after sending the response, or right below on failure.
        var file = new FileStream(
            Path.Combine(Path.GetTempPath(), $"b2e-products-{Guid.NewGuid():N}.xlsx"),
            FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None, bufferSize: 81920,
            FileOptions.DeleteOnClose | FileOptions.Asynchronous);
        try
        {
            await productService.ExportExcelAsync(file, ct);
            file.Position = 0;

            var now = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, timeZone);
            return File(file, XlsxMimeType, $"produtos-{now:yyyyMMdd-HHmm}.xlsx");
        }
        catch
        {
            // The response never took the stream: release it (and the file) and let the error propagate.
            await file.DisposeAsync();
            throw;
        }
    }

    private ObjectResult ProductNotFound() =>
        Problem(statusCode: StatusCodes.Status404NotFound, title: "Produto não encontrado. Ele pode ter sido excluído.");
}
