-- 02 - Tables
-- Table and column names follow the specification.
USE B2eProdutos;
GO

-- Senha stores the BCrypt hash (60 chars), never the plain password.
-- 100 leaves room to switch algorithms later without a migration.
IF OBJECT_ID(N'dbo.Usuario', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Usuario
    (
        IdUsuario    INT IDENTITY(1,1) NOT NULL,
        Login        NVARCHAR(50)      NOT NULL,
        Senha        NVARCHAR(100)     NOT NULL,
        DataInclusao DATETIME2(0)      NOT NULL
            CONSTRAINT DF_Usuario_DataInclusao DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT PK_Usuario PRIMARY KEY (IdUsuario),
        CONSTRAINT UQ_Usuario_Login UNIQUE (Login)
    );
END
GO

-- Valor is DECIMAL(18,2): money never goes in FLOAT.
-- DataInclusao is UTC; each client converts it to the viewer's time zone.
-- Versao (ROWVERSION) changes on every write and backs optimistic concurrency (HTTP 409).
IF OBJECT_ID(N'dbo.Produto', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Produto
    (
        IdProduto    INT IDENTITY(1,1) NOT NULL,
        Nome         NVARCHAR(150)     NOT NULL,
        Valor        DECIMAL(18,2)     NOT NULL,
        DataInclusao DATETIME2(0)      NOT NULL
            CONSTRAINT DF_Produto_DataInclusao DEFAULT (SYSUTCDATETIME()),
        Versao       ROWVERSION        NOT NULL,

        CONSTRAINT PK_Produto PRIMARY KEY (IdProduto),
        CONSTRAINT CK_Produto_Valor CHECK (Valor > 0)
    );
END
GO

-- Covering index for the listing: sorted by Nome (IdProduto comes along as the clustered key),
-- with Valor and DataInclusao included, so a page is read from the index alone.
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = N'IX_Produto_Nome' AND object_id = OBJECT_ID(N'dbo.Produto'))
BEGIN
    CREATE INDEX IX_Produto_Nome ON dbo.Produto (Nome) INCLUDE (Valor, DataInclusao);
END
GO
