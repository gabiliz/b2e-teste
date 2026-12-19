-- 03 - Database login for the API (least privilege)
-- The API does not connect as "sa": this login can only read and write data in B2eProdutos.
-- Local development password; in production it would come from a secrets vault.
-- Run as an administrator (e.g. sa).
USE master;
GO

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'b2e_api')
    CREATE LOGIN b2e_api WITH PASSWORD = N'B2e@Api123', CHECK_POLICY = ON;
GO

USE B2eProdutos;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'b2e_api')
    CREATE USER b2e_api FOR LOGIN b2e_api;
GO

ALTER ROLE db_datareader ADD MEMBER b2e_api;
ALTER ROLE db_datawriter ADD MEMBER b2e_api;
GO
