using System.Globalization;
using B2e.Products.Domain.Entities;
using B2e.Products.Infrastructure.Export;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using DocumentFormat.OpenXml.Validation;

namespace B2e.Products.UnitTests.Infrastructure;

public class XlsxStreamingExporterTests
{
    private static readonly TimeZoneInfo Brasilia = TimeZoneLoader.Load("America/Sao_Paulo");

    private static async IAsyncEnumerable<Product> Products(int count)
    {
        for (var i = 1; i <= count; i++)
        {
            await Task.Yield();
            yield return new Product($"Produto {i}", i * 1.5m);
        }
    }

    private static async IAsyncEnumerable<Product> Single(Product product)
    {
        await Task.Yield();
        yield return product;
    }

    private static async Task<MemoryStream> Export(IAsyncEnumerable<Product> products)
    {
        var destination = new MemoryStream();
        await new XlsxStreamingExporter(Brasilia).ExportProductsAsync(products, destination, default);
        destination.Position = 0;
        return destination;
    }

    private static List<Row> Rows(SpreadsheetDocument document) =>
        document.WorkbookPart!.WorksheetParts.Single().Worksheet.GetFirstChild<SheetData>()!.Elements<Row>().ToList();

    [Fact]
    public async Task GeneratedFile_PassesTheOfficialOpenXmlValidator()
    {
        using var file = await Export(Products(3));
        using var document = SpreadsheetDocument.Open(file, isEditable: false);

        Assert.Empty(new OpenXmlValidator().Validate(document).Select(e => e.Description));
    }

    [Fact]
    public async Task GeneratedFile_HasHeaderAndOneRowPerProduct()
    {
        using var file = await Export(Products(3));
        using var document = SpreadsheetDocument.Open(file, isEditable: false);
        var rows = Rows(document);

        Assert.Equal(4, rows.Count);
        Assert.Equal("Nome", rows[0].Elements<Cell>().ElementAt(1).InnerText);
        Assert.Equal("Produto 2", rows[2].Elements<Cell>().ElementAt(1).InnerText);
        Assert.Equal(3m, decimal.Parse(rows[2].Elements<Cell>().ElementAt(2).CellValue!.Text, CultureInfo.InvariantCulture));
    }

    [Fact]
    public async Task WithoutProducts_WritesOnlyTheHeader()
    {
        using var file = await Export(Products(0));
        using var document = SpreadsheetDocument.Open(file, isEditable: false);

        Assert.Single(Rows(document));
    }

    [Fact]
    public async Task CreatedAt_IsWrittenInBrasiliaTime()
    {
        // 02:30 UTC on the 19th is still 23:30 on the 18th in Brasília.
        var product = new Product("Caneca", 10m);
        typeof(Product).GetProperty(nameof(Product.CreatedAt))!
            .SetValue(product, new DateTime(2026, 12, 19, 2, 30, 0, DateTimeKind.Utc));

        using var file = await Export(Single(product));
        using var document = SpreadsheetDocument.Open(file, isEditable: false);
        var dateCell = Rows(document)[1].Elements<Cell>().ElementAt(3);

        var date = DateTime.FromOADate(double.Parse(dateCell.CellValue!.Text, CultureInfo.InvariantCulture));
        Assert.Equal(new DateTime(2026, 12, 18, 23, 30, 0), date);
    }
}
