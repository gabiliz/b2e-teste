-- 06 - (Optional) Bulk data for load testing pagination and export
-- Inserts @Count products in a single INSERT ... SELECT. Running it again does not duplicate.
-- To remove: DELETE FROM dbo.Produto WHERE Nome LIKE N'Produto de teste %';
USE B2eProdutos;
GO

DECLARE @Count INT = 10000;

IF NOT EXISTS (SELECT 1 FROM dbo.Produto WHERE Nome LIKE N'Produto de teste %')
BEGIN
    ;WITH Numbers AS (
        SELECT TOP (@Count) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS N
        FROM sys.all_objects a CROSS JOIN sys.all_objects b
    )
    INSERT INTO dbo.Produto (Nome, Valor)
    SELECT
        N'Produto de teste ' + RIGHT(N'00000' + CAST(N AS NVARCHAR(10)), 5),
        CAST(((N * 7919) % 500000) / 100.0 + 0.99 AS DECIMAL(18,2)) -- always > 0
    FROM Numbers;
END
GO
