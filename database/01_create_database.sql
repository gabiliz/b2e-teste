-- 01 - Database (idempotent)
IF DB_ID(N'B2eProdutos') IS NULL
BEGIN
    CREATE DATABASE B2eProdutos;
END
GO
