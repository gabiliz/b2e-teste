-- 05 - (Optional) Sample products for trying out pagination and sorting
USE B2eProdutos;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Produto)
BEGIN
    INSERT INTO dbo.Produto (Nome, Valor) VALUES
        (N'Teclado mecânico',        349.90),
        (N'Mouse sem fio',           129.90),
        (N'Monitor 27"',            1899.00),
        (N'Headset USB',             259.90),
        (N'Webcam Full HD',          299.00),
        (N'Cadeira ergonômica',     1499.00),
        (N'Mesa digitalizadora',     459.90),
        (N'Hub USB-C',               189.90),
        (N'SSD 1TB',                 499.90),
        (N'Notebook 14"',           4599.00),
        (N'Suporte para notebook',    99.90),
        (N'Microfone condensador',   389.00);
END
GO
