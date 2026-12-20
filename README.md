# B2E Produtos

Cadastro de produtos com login: API em .NET 8, banco SQL Server e front em React. Teste técnico da B2E Group.

![Lista de produtos](docs/images/lista.png)

| Login | Cadastro | Edição | Exclusão |
|---|---|---|---|
| ![Login](docs/images/login.png) | ![Página de cadastro](docs/images/cadastro.png) | ![Modal de edição](docs/images/editar.png) | ![Modal de exclusão](docs/images/excluir.png) |

## O que tem

- **Login** com usuário e senha. A senha fica no banco como hash BCrypt, e o script SQL já inclui o usuário de teste.
- **Lista de produtos** com nome, valor (R$) e botão de excluir; paginação, ordenação por nome (asc/desc) e busca.
- **Download em Excel** (.xlsx) de todos os produtos cadastrados.
- **Página de cadastro** com Nome, Valor, [Fechar] e [Salvar].
- **Edição em modal**, aberto ao clicar na linha, já preenchido, com [Fechar] e [Salvar].
- **Exclusão** com a pergunta "Realmente deseja excluir este produto?" e [Não] [Sim].
- A lista recarrega sozinha depois de salvar ou excluir.

As decisões de arquitetura, segurança e desempenho estão em **[docs/ARQUITETURA.md](docs/ARQUITETURA.md)**.

## Arquitetura

```mermaid
flowchart LR
    U([Navegador]) -->|":5173"| W["Front<br/>React + Vite<br/>(nginx no Docker)"]
    U -->|"fetch com cookie httpOnly<br/>:5080"| A

    subgraph A["API .NET 8"]
        direction TB
        API["Api<br/>controllers, auth, erros"] --> APP["Application<br/>casos de uso, DTOs"]
        APP --> DOM["Domain<br/>entidades e regras"]
        INF["Infrastructure<br/>EF Core, JWT, BCrypt, Excel"] --> APP
    end

    INF -->|"login b2e_api<br/>(só lê e grava)"| DB[("SQL Server<br/>B2eProdutos")]
```

| Camada | Tecnologia |
|---|---|
| Banco | SQL Server 2022, scripts versionados em [`database/`](database) |
| API | .NET 8, ASP.NET Core, EF Core 8, JWT em cookie `httpOnly`, BCrypt, Swagger |
| Front | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router |
| Testes | xUnit, Testcontainers, Vitest, Testing Library, Playwright, axe-core |

## Usuário de teste

| Login | Senha |
|---|---|
| `admin` | `Admin@123` |

Criado por [`database/04_insert_user.sql`](database/04_insert_user.sql).

### Sobre as senhas no repositório

Todas as senhas versionadas são de **desenvolvimento local** e existem só para o projeto rodar com um comando:

| Senha | Onde | Para quê |
|---|---|---|
| `Admin@123` | `04_insert_user.sql` (no banco fica só o hash BCrypt) | Usuário de teste da tela de login |
| `B2e@Api123` | `03_create_login_api.sql`, `appsettings.json`, `docker-compose.yml` | Login `b2e_api` que a API usa no SQL Server |
| `B2e@Local123` | `docker-compose.yml` | Usuário `sa` do SQL Server no Docker |

O SQL Server do Docker só aceita conexões da própria máquina (`127.0.0.1:1433`). Em produção, a string de conexão e a chave do JWT viriam de variáveis de ambiente ou de um cofre de segredos (Azure Key Vault, AWS Secrets Manager), nunca do repositório.

## Como rodar

### Baixar o código

```bash
git clone https://github.com/gabiliz/b2e-teste.git
cd b2e-teste
```

Todos os comandos abaixo partem dessa pasta.

### Opção 1: tudo no Docker (um comando)

Pré-requisito: Docker (Docker Desktop, OrbStack ou similar) com pelo menos 2 GB de memória livres para o SQL Server. Em Mac com Apple Silicon no Docker Desktop, deixe ligada a opção *Use Rosetta for x86_64/amd64 emulation* (Settings → General).

```bash
docker compose up -d --build
```

Na primeira vez leva alguns minutos (baixa a imagem do SQL Server e compila a API e o front). Depois:

| O quê | Endereço |
|---|---|
| Aplicação | http://localhost:5173 |
| API (Swagger) | http://localhost:5080/swagger |
| Health checks | http://localhost:5080/health/live e http://localhost:5080/health/ready |

O serviço `db-init` roda os scripts 01 a 05 sozinho: cria o banco, as tabelas, o login da API, o usuário de teste e 12 produtos de exemplo. Os scripts podem rodar de novo sem duplicar nada.

Para conferir se subiu, `docker compose ps` deve mostrar `b2e-sqlserver`, `b2e-api` e `b2e-web` rodando, e http://localhost:5080/health/ready deve responder `Healthy`. Depois é só abrir http://localhost:5173 e entrar com `admin` / `Admin@123`.

Para parar:

```bash
docker compose down
```

Para parar e apagar o banco (a próxima subida recria tudo do zero):

```bash
docker compose down -v
```

### Opção 2: API e front na máquina, banco no Docker

Pré-requisitos:

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) (confira com `dotnet --version`)
- [Node](https://nodejs.org) 20.19+ ou 22.12+ (confira com `node --version`)
- pnpm: com o Node instalado, rode `corepack enable` e a versão certa (a do `package.json`) é usada sozinha
- Docker, para o SQL Server

1. Banco (só ele e os scripts):

   ```bash
   docker compose up -d sqlserver db-init
   ```

2. API, em http://localhost:5080 (Swagger em `/swagger`):

   ```bash
   cd backend
   dotnet run --project src/B2e.Products.Api --launch-profile http
   ```

3. Front, em http://localhost:5173, num segundo terminal:

   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```

Se o Docker estiver com a API ou o front da opção 1 rodando, pare antes com `docker compose stop api web`, porque as portas são as mesmas.

### Mais produtos para testar a paginação

O script opcional `06` insere 10 mil produtos de uma vez:

```bash
docker compose run --rm --entrypoint /opt/mssql-tools18/bin/sqlcmd db-init -S sqlserver -U sa -P 'B2e@Local123' -C -b -i /scripts/06_seed_bulk_optional.sql
```

## Configuração

### URL da API no React

Fica na variável **`VITE_API_URL`**, lida pelo Vite no momento do build:

| Onde | Arquivo | Valor padrão |
|---|---|---|
| Rodando com `pnpm dev` | [`frontend/.env`](frontend/.env) | `http://localhost:5080` |
| Só na sua máquina, sem alterar o repositório | `frontend/.env.local` (não versionado; tem prioridade sobre o `.env`) | — |
| Docker | `build.args.VITE_API_URL` do serviço `web` no [`docker-compose.yml`](docker-compose.yml) | `http://localhost:5080` |

Mudando a URL no Docker, mude também `API_ORIGIN` no mesmo serviço: é a origem liberada na Content-Security-Policy do nginx.

O código que usa a variável está em [`frontend/src/lib/api-client.ts`](frontend/src/lib/api-client.ts).

### String de conexão da API

Em [`backend/src/B2e.Products.Api/appsettings.json`](backend/src/B2e.Products.Api/appsettings.json), na chave `ConnectionStrings:DefaultConnection`:

```json
"ConnectionStrings": {
  "DefaultConnection": "Server=localhost,1433;Database=B2eProdutos;User Id=b2e_api;Password=B2e@Api123;TrustServerCertificate=True"
}
```

Também pode vir de variável de ambiente, que tem prioridade sobre o arquivo: `ConnectionStrings__DefaultConnection` (é assim que o Docker faz).

Outras configurações no mesmo arquivo:

| Chave | Para quê |
|---|---|
| `Cors:Origins` | Endereços do front que podem chamar a API |
| `Jwt:Key`, `Jwt:Issuer`, `Jwt:Audience`, `Jwt:ExpirationMinutes` | Token de sessão. A chave precisa ter pelo menos 32 caracteres, ou a API não sobe |
| `LoginRateLimit:PermitsPerMinute` | Tentativas de login por minuto por IP (padrão 5) |
| `Export:TimeZone` | Fuso das datas no Excel (padrão `America/Sao_Paulo`) |
| `Swagger:Enabled` | Liga o Swagger fora do ambiente de desenvolvimento |

## Banco de dados

Os scripts ficam em [`database/`](database) e rodam nesta ordem:

| Script | O que faz |
|---|---|
| `01_create_database.sql` | Cria o banco `B2eProdutos` |
| `02_create_tables.sql` | Cria as tabelas `Produto` (IdProduto, Nome, Valor, DataInclusao) e `Usuario` (IdUsuario, Login, Senha, DataInclusao), com chaves, `CHECK (Valor > 0)` e índice por nome |
| `03_create_login_api.sql` | Cria o login `b2e_api`, que só lê e grava dados (sem permissão para criar ou apagar tabelas) |
| `04_insert_user.sql` | Insere o usuário `admin` com a senha em hash BCrypt |
| `05_seed_products.sql` | 12 produtos de exemplo |
| `06_seed_bulk_optional.sql` | Opcional: 10 mil produtos |

A tabela `Produto` tem uma coluna a mais, `Versao` (`ROWVERSION`): ela impede que duas pessoas editando o mesmo produto apaguem a alteração uma da outra. Quem salva por último recebe um aviso para carregar a versão atual.

Para rodar os scripts em outro SQL Server, execute-os na ordem com `sqlcmd` ou no SSMS/Azure Data Studio.

## API

Documentação interativa no Swagger: http://localhost:5080/swagger. Para testar por lá, chame `POST /api/auth/login` primeiro: a resposta grava o cookie de sessão e as outras chamadas da página já o enviam.

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/api/auth/login` | Entra e grava o cookie de sessão |
| `GET` | `/api/auth/me` | Usuário logado (401 sem sessão) |
| `POST` | `/api/auth/logout` | Sai (apaga o cookie) |
| `GET` | `/api/products?page=1&pageSize=10&sort=asc&search=` | Lista paginada, ordenada por nome |
| `GET` | `/api/products/{id}` | Um produto |
| `POST` | `/api/products` | Cadastra |
| `PUT` | `/api/products/{id}` | Altera (envia a `version` recebida, para detectar conflito) |
| `DELETE` | `/api/products/{id}` | Exclui |
| `GET` | `/api/products/export` | Todos os produtos em .xlsx |

Os erros seguem o padrão ProblemDetails (RFC 7807) com mensagens em português.

## Testes

| Comando | Pasta | O que roda |
|---|---|---|
| `dotnet test` | `backend` | Testes de unidade e de integração da API. Os de integração sobem um SQL Server descartável com Testcontainers, então o Docker precisa estar rodando |
| `pnpm test` | `frontend` | Testes de componentes (Vitest + Testing Library) |
| `pnpm lint` | `frontend` | Lint e formatação (Biome) |
| `pnpm test:e2e` | `frontend` | Ponta a ponta e acessibilidade (Playwright + axe) |

Antes do primeiro `pnpm test:e2e`, instale o navegador do Playwright:

```bash
cd frontend
pnpm exec playwright install chromium
```

Os testes ponta a ponta precisam do banco e da API rodando (opção 1 ou 2). Se não houver nada em http://localhost:5173, o Playwright sobe o front sozinho com `pnpm dev`.

A CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda tudo isso a cada push, incluindo o Playwright contra o projeto inteiro subido com `docker compose`.

## Estrutura

```
.
├── backend/
│   ├── src/
│   │   ├── B2e.Products.Api/             # controllers, autenticação, erros, Swagger
│   │   ├── B2e.Products.Application/     # casos de uso e DTOs
│   │   ├── B2e.Products.Domain/          # entidades e regras de negócio
│   │   └── B2e.Products.Infrastructure/  # EF Core, JWT, BCrypt, exportação Excel
│   └── tests/
│       ├── B2e.Products.UnitTests/
│       └── B2e.Products.IntegrationTests/
├── frontend/
│   ├── src/
│   │   ├── components/                   # botões, campos, modal, tooltip, layout
│   │   ├── features/auth/                # login e sessão
│   │   ├── features/products/            # lista, cadastro, edição, exclusão, Excel
│   │   └── lib/                          # cliente HTTP, formatação, hooks
│   └── e2e/                              # Playwright
├── database/                             # scripts SQL
├── docs/ARQUITETURA.md                   # decisões técnicas
└── docker-compose.yml
```

## Problemas comuns

- **No Mac, a API não responde na porta 5000.** O macOS usa a 5000 para o Receptor AirPlay. Por isso a API usa a 5080.
- **"Muitas tentativas de login".** O login aceita 5 tentativas por minuto por IP. Espere um minuto.
- **O login funciona, mas a lista dá 401.** Acesse o front por `http://localhost:5173`, não por `127.0.0.1`: o cookie de sessão é do domínio `localhost`.
- **`dotnet test` falha ao iniciar os testes de integração.** O Docker precisa estar rodando.
- **O `b2e-sqlserver` não sobe: porta 1433 em uso.** Já existe um SQL Server instalado na máquina. No `docker-compose.yml`, troque `127.0.0.1:1433:1433` por `127.0.0.1:1434:1433`. Na opção 2, use também `Server=localhost,1434` na string de conexão do `appsettings.json`.
- **Portas 5080 ou 5173 em uso.** Outro programa (ou a outra opção de execução) está usando a porta. Pare o que estiver nela: a URL da API e a origem do front estão amarradas a essas portas no CORS, na CSP e no `VITE_API_URL`.
- **Primeira subida do SQL Server lenta em Mac com Apple Silicon.** A imagem é amd64 e roda via Rosetta; o `db-init` espera o banco ficar saudável antes de rodar os scripts.
