using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml;
using B2e.Products.Application.Abstractions;
using B2e.Products.Domain.Entities;

namespace B2e.Products.Infrastructure.Export;

/// <summary>
/// Streams an .xlsx without third-party libraries. An .xlsx is a zip of XML files: ZipArchive in
/// Create mode writes each entry in sequence and XmlWriter writes one row per product as it arrives
/// from the database, so memory stays flat whether there are 100 or 100,000 products.
/// Dates are stored in UTC and written in the configured time zone, since Excel has no time zones.
/// </summary>
public partial class XlsxStreamingExporter(TimeZoneInfo timeZone) : IExcelExporter
{
    private const string SpreadsheetNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

    private const string HeaderStyle = "1";
    private const string CurrencyStyle = "2";
    private const string DateStyle = "3";

    public async Task ExportProductsAsync(IAsyncEnumerable<Product> products, Stream destination, CancellationToken ct)
    {
        using var zip = new ZipArchive(destination, ZipArchiveMode.Create, leaveOpen: true);

        WriteEntry(zip, "[Content_Types].xml", ContentTypes);
        WriteEntry(zip, "_rels/.rels", RootRelationships);
        WriteEntry(zip, "xl/_rels/workbook.xml.rels", WorkbookRelationships);
        WriteEntry(zip, "xl/styles.xml", Styles);

        var lastRow = await WriteSheetAsync(zip, products, ct);

        // Written last because the auto filter needs the last row number.
        WriteEntry(zip, "xl/workbook.xml", Workbook(lastRow));
    }

    private async Task<int> WriteSheetAsync(ZipArchive zip, IAsyncEnumerable<Product> products, CancellationToken ct)
    {
        var entry = zip.CreateEntry("xl/worksheets/sheet1.xml", CompressionLevel.Fastest);
        await using var stream = entry.Open();
        using var xml = XmlWriter.Create(stream, new XmlWriterSettings { Encoding = new UTF8Encoding(false) });

        xml.WriteStartDocument(standalone: true);
        xml.WriteStartElement("worksheet", SpreadsheetNs);

        // Frozen header row.
        xml.WriteStartElement("sheetViews");
        xml.WriteStartElement("sheetView");
        xml.WriteAttributeString("workbookViewId", "0");
        xml.WriteStartElement("pane");
        xml.WriteAttributeString("ySplit", "1");
        xml.WriteAttributeString("topLeftCell", "A2");
        xml.WriteAttributeString("activePane", "bottomLeft");
        xml.WriteAttributeString("state", "frozen");
        xml.WriteEndElement();
        xml.WriteEndElement();
        xml.WriteEndElement();

        // Fixed widths: auto-fit would require reading every row before writing.
        xml.WriteStartElement("cols");
        Column(xml, 1, 10);
        Column(xml, 2, 50);
        Column(xml, 3, 18);
        Column(xml, 4, 20);
        xml.WriteEndElement();

        xml.WriteStartElement("sheetData");

        var row = 1;
        StartRow(xml, row);
        TextCell(xml, "A1", "Id", HeaderStyle);
        TextCell(xml, "B1", "Nome", HeaderStyle);
        TextCell(xml, "C1", "Valor (R$)", HeaderStyle);
        TextCell(xml, "D1", "Data de inclusão", HeaderStyle);
        xml.WriteEndElement();

        await foreach (var product in products.WithCancellation(ct))
        {
            row++;
            var n = row.ToString(CultureInfo.InvariantCulture);

            StartRow(xml, row);
            NumberCell(xml, $"A{n}", product.Id.ToString(CultureInfo.InvariantCulture), style: null);
            TextCell(xml, $"B{n}", product.Name, style: null);
            // A real number formatted as currency, so it can be summed in Excel.
            NumberCell(xml, $"C{n}", product.Price.ToString(CultureInfo.InvariantCulture), CurrencyStyle);
            NumberCell(xml, $"D{n}", TimeZoneInfo.ConvertTimeFromUtc(product.CreatedAt, timeZone).ToOADate().ToString(CultureInfo.InvariantCulture), DateStyle);
            xml.WriteEndElement();
        }

        xml.WriteEndElement(); // sheetData

        xml.WriteStartElement("autoFilter");
        xml.WriteAttributeString("ref", $"A1:D{row}");
        xml.WriteEndElement();

        xml.WriteEndElement(); // worksheet
        xml.WriteEndDocument();
        return row;
    }

    private static void Column(XmlWriter xml, int index, int width)
    {
        xml.WriteStartElement("col");
        xml.WriteAttributeString("min", index.ToString(CultureInfo.InvariantCulture));
        xml.WriteAttributeString("max", index.ToString(CultureInfo.InvariantCulture));
        xml.WriteAttributeString("width", width.ToString(CultureInfo.InvariantCulture));
        xml.WriteAttributeString("customWidth", "1");
        xml.WriteEndElement();
    }

    private static void StartRow(XmlWriter xml, int row)
    {
        xml.WriteStartElement("row");
        xml.WriteAttributeString("r", row.ToString(CultureInfo.InvariantCulture));
    }

    // Inline strings avoid the shared strings table, which would have to live in memory.
    private static void TextCell(XmlWriter xml, string reference, string value, string? style)
    {
        xml.WriteStartElement("c");
        xml.WriteAttributeString("r", reference);
        if (style is not null) xml.WriteAttributeString("s", style);
        xml.WriteAttributeString("t", "inlineStr");
        xml.WriteStartElement("is");
        xml.WriteElementString("t", InvalidXmlChars().Replace(value, string.Empty));
        xml.WriteEndElement();
        xml.WriteEndElement();
    }

    private static void NumberCell(XmlWriter xml, string reference, string value, string? style)
    {
        xml.WriteStartElement("c");
        xml.WriteAttributeString("r", reference);
        if (style is not null) xml.WriteAttributeString("s", style);
        xml.WriteElementString("v", value);
        xml.WriteEndElement();
    }

    private static void WriteEntry(ZipArchive zip, string path, string content)
    {
        using var stream = zip.CreateEntry(path, CompressionLevel.Fastest).Open();
        using var writer = new StreamWriter(stream, new UTF8Encoding(false));
        writer.Write(content);
    }

    // Control characters are not allowed in XML and would corrupt the file.
    [GeneratedRegex(@"[\x00-\x08\x0B\x0C\x0E-\x1F]")]
    private static partial Regex InvalidXmlChars();

    private const string ContentTypes = """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Default Extension="xml" ContentType="application/xml"/>
          <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
          <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
          <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
        </Types>
        """;

    private const string RootRelationships = """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
        </Relationships>
        """;

    private const string WorkbookRelationships = """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
          <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
        </Relationships>
        """;

    // cellXfs: 0 = default, 1 = header, 2 = currency, 3 = date.
    private const string Styles = """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
          <numFmts count="2">
            <numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/>
            <numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/>
          </numFmts>
          <fonts count="2">
            <font><sz val="11"/><name val="Calibri"/></font>
            <font><b/><sz val="11"/><name val="Calibri"/></font>
          </fonts>
          <fills count="3">
            <fill><patternFill patternType="none"/></fill>
            <fill><patternFill patternType="gray125"/></fill>
            <fill><patternFill patternType="solid"><fgColor rgb="FFE9ECEF"/></patternFill></fill>
          </fills>
          <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
          <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
          <cellXfs count="4">
            <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
            <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
            <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
            <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
          </cellXfs>
          <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
        </styleSheet>
        """;

    private static string Workbook(int lastRow) => $"""
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <sheets><sheet name="Produtos" sheetId="1" r:id="rId1"/></sheets>
          <definedNames>
            <definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Produtos!$A$1:$D${lastRow}</definedName>
          </definedNames>
        </workbook>
        """;
}
