-- 04 - Test user
--   Login: admin
--   Senha: Admin@123  (test password, documented in the README)
-- Stored as a BCrypt hash (work factor 11). To add another user, generate the hash
-- outside the database, e.g. BCrypt.Net.BCrypt.HashPassword("password").
USE B2eProdutos;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Usuario WHERE Login = N'admin')
BEGIN
    INSERT INTO dbo.Usuario (Login, Senha)
    VALUES (N'admin', N'$2a$11$CCxBxYl1pFxCcOyogyIUK..2XwbZhPwYYWP.tsUPvQVkQ3rNkpMOC');
END
GO
