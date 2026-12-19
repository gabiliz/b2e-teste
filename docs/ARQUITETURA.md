# Decisões de arquitetura

## Visão geral

A API segue uma arquitetura em camadas (no estilo Clean Architecture), com as dependências sempre apontando para dentro:

```
Api  ──►  Application  ──►  Domain
 │                            ▲
 └──►  Infrastructure  ───────┘
```

| Projeto | Responsabilidade | Conhece |
|---|---|---|
| `B2e.Products.Domain` | Entidades (`Product`, `User`) com as próprias regras e os contratos dos repositórios | ninguém |
| `B2e.Products.Application` | Casos de uso (`ProductService`, `AuthService`), DTOs e contratos de serviços externos (hash, token, Excel) | Domain |
| `B2e.Products.Infrastructure` | Implementações concretas: EF Core + SQL Server, BCrypt, JWT e exportação .xlsx em streaming | Application, Domain |
| `B2e.Products.Api` | HTTP: controllers, autenticação, CORS, Swagger, tratamento de erros | Application, Infrastructure (só para registrar as dependências) |
| `B2e.Products.UnitTests` | Testes do domínio, dos casos de uso, do hash do script SQL, do .xlsx gerado e do fuso horário | todos |

## Por que essa estrutura

- **Regra de negócio isolada.** Nome obrigatório, valor maior que zero e arredondamento para duas casas ficam na entidade `Produto`. Nenhum controller, script ou cliente consegue criar um produto inválido.
- **Convenção de nomes.** Código, rotas da API e JSON em inglês. Ficam em português o que o usuário vê (telas, mensagens de erro, URLs do front como `/produtos?busca=`) e as tabelas e colunas do banco, cujos nomes vêm do enunciado (`Produto.IdProduto` é mapeado para `Product.Id` no EF).
- **Testável sem banco.** Os serviços dependem de interfaces. Os testes trocam o EF Core por um repositório em memória (`FakeProductRepository`).
- **Troca de tecnologia localizada.** Para usar stored procedures em vez do EF (o enunciado permite os dois), basta reescrever os repositórios na Infrastructure. Application e Domain não mudam.
- **Controllers magros.** O controller só traduz HTTP: recebe o pedido, chama o serviço e devolve o status code.

## Decisões pontuais

| Decisão | Motivo |
|---|---|
| EF Core **sem migrations** | O enunciado pede os scripts SQL versionados. Eles são a fonte da verdade do esquema, e o EF só mapeia as classes para as tabelas. |
| DTOs na entrada e na saída | A API controla o que o cliente pode enviar (`Nome` e `Valor`) e o que ele recebe. A entidade nunca é exposta diretamente. |
| Paginação e ordenação no banco | `Skip`/`Take` viram `OFFSET ... FETCH` no SQL. O desempate por `IdProduto` evita itens repetidos ou pulados entre páginas. |
| BCrypt (work factor 11) | O hash carrega o salt e o custo. Um teste lê o hash de `database/04_insert_user.sql` e confirma que a API aceita a senha documentada. |
| Mesma resposta **e o mesmo tempo** para usuário inexistente e senha errada | Não revela quais logins existem. Quando o login não existe, o BCrypt roda contra um hash fictício: sem isso, a resposta sairia ~200 ms mais rápida e entregaria a informação (ataque de *timing*). |
| JWT HS256, 2 horas, num cookie `httpOnly` | Não guarda sessão no servidor. Emissor, audiência, assinatura e validade são conferidos a cada requisição. O token vai no cookie `b2e_session` e nunca chega ao JavaScript (ver "Segurança"). |
| A API não sobe com chave fraca | Se `Jwt:Key` faltar ou tiver menos de 32 bytes (256 bits, o mínimo do HS256), a API falha na inicialização com a mensagem do motivo, em vez de quebrar no primeiro login. |
| `IExceptionHandler` + ProblemDetails | Todos os erros saem no mesmo formato JSON (RFC 7807), com mensagens em português e o `traceId` da requisição. |
| Correlation ID em toda requisição | Cada requisição recebe um id: o do cabeçalho `X-Correlation-Id` enviado pelo cliente (se for válido) ou um novo. Ele volta no cabeçalho da resposta, entra em todas as linhas de log daquela requisição e é o `traceId` das respostas de erro. Se alguém reporta um erro, esse id leva direto aos logs. Uma linha de log por requisição com método, rota, status e duração; fora do ambiente de desenvolvimento, os logs saem em JSON, um objeto por linha. |
| CORS restrito às origens configuradas | Libera só o front (`Cors:Origins` no appsettings), com credenciais (o cookie). Expõe o `Content-Disposition` (download do Excel) e o `X-Correlation-Id`. |
| Formatação conferida na CI | `.editorconfig` na raiz define o estilo (indentação, `using` ordenados, nomes: `_campo`, `IInterface`, constantes em PascalCase). A CI roda `dotnet format --verify-no-changes` e falha se algum arquivo fugir do padrão. |
| Aviso é erro, nos dois lados | API: `Directory.Build.props` liga os analisadores do .NET (`AnalysisLevel latest-recommended`), aplica o estilo no build e trata todo aviso como erro. Logs usam `[LoggerMessage]` (gerado em compilação, sem custo de formatação). Front: TypeScript `strict` e **Biome**, que faz lint e formatação numa ferramenta só (no lugar de ESLint + Prettier): regras de React Hooks, acessibilidade, TypeScript (sem `any`, sem `!`), promises sem tratamento, ciclos de import e blocos vazios; formatação e ordem dos imports conferidas na CI com `biome ci`, o equivalente do `dotnet format` no back. Onde uma regra não se aplica, a exceção fica na linha (`biome-ignore`), e o Biome exige escrever o motivo nela. |
| Sem `catch` vazio | Todo `catch` trata um erro específico ou limpa um recurso e relança (`throw;`). Exemplos: o front só considera "sem corpo" um JSON malformado (`SyntaxError`), qualquer outro erro sobe; um hash BCrypt inválido no banco recusa o login **e** vai para o log como erro, porque é dado corrompido, não senha errada. |
| Datas em UTC no banco (`SYSUTCDATETIME()`) | O servidor pode estar em qualquer fuso (o container do SQL Server roda em UTC). A API devolve a data com `Z` no fim e cada tela converte: o navegador para o fuso de quem vê, e o Excel para o horário de Brasília (`Export:TimeZone`), porque o Excel não tem noção de fuso. |
| Busca com `LIKE '%termo%'` e collation `Latin1_General_CI_AI` | Acha o termo em qualquer parte do nome, sem diferenciar maiúsculas nem acentos ("agua" acha "Garrafa de água"). O EF escapa `%`, `_` e `[` digitados pelo usuário. Trade-off: com `%` no início o índice não ajuda e o SQL lê a tabela toda. Com 10 mil linhas responde em milissegundos; com milhões, o caminho seria Full-Text Search ou um motor de busca. |
| Versões de pacotes fixas e `global.json` | O build sai igual em qualquer máquina, mesmo que ela tenha um SDK mais novo instalado. |

## Segurança

| Ameaça | Proteção |
|---|---|
| Senha vazada do banco | Só o hash BCrypt é gravado. |
| Força bruta no login | **Limite de 5 tentativas por minuto por IP** (rate limiter nativo do .NET 8). A 6ª recebe `429` com `Retry-After` e mensagem em português. Configurável em `LoginRateLimit:PermitsPerMinute`. |
| Descobrir quais logins existem | Mesma mensagem e mesmo tempo de resposta (ver acima). |
| API comprometida | A API conecta com o login `b2e_api` (`database/03_create_login_api.sql`), que só lê e grava dados (`db_datareader` + `db_datawriter`). Não cria nem apaga tabelas, não vê outros bancos. Testado: `DROP TABLE` com esse login é negado. No Docker, a API também roda sem root. |
| Acesso sem login | Todas as rotas de produto exigem o JWT, lido do cookie de sessão. |
| XSS roubando a sessão | O JWT fica num cookie `httpOnly`: o JavaScript da página não consegue lê-lo, então um script injetado não tem como levar o token embora. O front não guarda nada de sessão no `localStorage`; ele pergunta à API quem está logado (`GET /api/auth/me`). |
| XSS injetando script | **Content-Security-Policy** no nginx: só roda script servido pelo próprio site (`script-src 'self'`, sem `inline`), e a página só conversa com ela mesma e com a API (`connect-src`). O React escapa todo texto renderizado e a aplicação não usa `dangerouslySetInnerHTML`. |
| CSRF (outro site usando o cookie) | Cookie `SameSite=Strict`: o navegador não o envia em requisições que partem de outro site. Além disso, a API só aceita JSON no corpo e o CORS só libera a origem do front; `PUT` e `DELETE` passam por *preflight*. |
| Clickjacking (a tela dentro de um iframe de outro site) | `X-Frame-Options: DENY` e `frame-ancestors 'none'` na CSP. |
| Navegador "adivinhando" o tipo de arquivo | `X-Content-Type-Options: nosniff` no front e na API. Também: `Referrer-Policy: strict-origin-when-cross-origin` e `Permissions-Policy` desligando câmera, microfone e localização. |
| Outro site chamando a API pelo navegador | CORS só libera a origem do front. |
| Injeção de SQL | O EF Core sempre usa parâmetros. |
| Injeção de fórmula no Excel (nome `=HYPERLINK(...)`) | O texto vai como `inlineStr`: o Excel mostra, não executa. |

**Sessão por cookie, em detalhes:**
- `POST /api/auth/login` grava o cookie `b2e_session` (`HttpOnly`, `SameSite=Strict`, `Path=/api`, `Secure` quando a requisição é HTTPS) e devolve só o usuário e a validade, nunca o token.
- O front chama a API com `credentials: 'include'` e, ao abrir, consulta `GET /api/auth/me` para saber se a sessão ainda vale.
- `POST /api/auth/logout` apaga o cookie. Como ele é `httpOnly`, só a API consegue removê-lo.
- Por que funciona entre `localhost:5173` e `localhost:5080`: `SameSite` compara o *site* (domínio), não a porta. Em produção, front e API ficariam no mesmo domínio (por exemplo `app.empresa.com` e `api.empresa.com`).
- O 'unsafe-inline' em `style-src` da CSP existe porque a biblioteca de avisos (sonner) injeta uma tag `<style>`. Estilo inline não executa código; scripts continuam restritos.

**Escolha que eu documento em vez de mudar:**
- **Sem refresh token e "Sair" sem revogar no servidor.** O "Sair" apaga o cookie, mas um token copiado antes disso vale até expirar (2 h). Em produção: token de acesso curto (15 min), refresh token rotativo (também em cookie `httpOnly`) e uma lista de revogação.

## Consistência

- **Concorrência otimista.** A tabela tem uma coluna `Versao ROWVERSION`, que o SQL Server muda a cada gravação. O front recebe a versão ao listar e a devolve no `PUT`. O EF monta `UPDATE ... WHERE IdProduto = @id AND Versao = @originalVersion`: se outra pessoa salvou antes, nenhuma linha é afetada e a API responde **409 Conflict**. O modal avisa "Este produto foi alterado por outra pessoa" e oferece "Carregar versão atual". Sem isso, a última gravação apagaria a anterior sem ninguém saber.
- **Exclusão de algo que já não existe** responde 404, e o front avisa e recarrega a lista.
- **Duplo envio** (clique duplo, rede lenta): o botão fica desabilitado durante o envio e o modal não fecha. O próximo passo seria uma `Idempotency-Key` no `POST`.

## Regras de validação (em todas as camadas)

| Regra | Front | API (DTO) | Domínio | Banco |
|---|---|---|---|---|
| Nome obrigatório (não vale só espaços) | ✔ | `[Required]` | `Produto.Atualizar` | `NOT NULL` |
| Nome com até 150 caracteres | ✔ | `[StringLength]` | ✔ | `NVARCHAR(150)` |
| Valor maior que zero | ✔ | `[Range(0.01, …)]` | ✔ (depois de arredondar) | `CHECK (Valor > 0)` |

O front valida para dar resposta imediata ao usuário. A API valida de novo porque o front nunca é a única barreira. O banco garante a regra mesmo para quem grava direto pelo SQL.

## Volume grande e internet lenta

Teste local com **10 mil produtos** (`database/06_seed_bulk_optional.sql`) e um teste pontual com **100 mil**:

| Cenário | Resultado |
|---|---|
| Página 1 de 1.002 (10 itens) | ~10–140 ms |
| Página 1.001 de 1.002 | ~8 ms |
| JSON de 50 itens, sem / com Brotli | 5.096 → 820 bytes |
| Exportar 10 mil produtos | ~0,1–0,3 s, 305 KB |
| Exportar 100 mil produtos | ~0,3–0,6 s, 2,4 MB |
| Exportar 100 mil com o heap do .NET limitado a **48 MB** | funciona (3 de 3) |

### API
- **Paginação no banco** (`OFFSET/FETCH`). O total vem de um `COUNT` separado.
- **Índice de cobertura** `IX_Produto_Nome (Nome) INCLUDE (Valor, DataInclusao)`. A página sai inteira do índice, já ordenada, sem consultar a tabela linha a linha.
- **Compressão Brotli/Gzip** nas respostas JSON. O .xlsx já é um zip e fica de fora.
- **Exportação em streaming:**
  - o EF lê os produtos um a um (`AsAsyncEnumerable`);
  - o exportador escreve o .xlsx linha a linha, com `ZipArchive` em modo `Create` e `XmlWriter`;
  - o arquivo vai para um temporário em disco, que é apagado sozinho ao terminar o envio (`DeleteOnClose`).

  A memória não cresce com o número de produtos. Bibliotecas como o ClosedXML montam a planilha inteira na memória antes de gravar. Testei também o OpenXML SDK: em modo leitura+escrita, ele guarda as partes na memória, e não aceita o modo só de escrita. Por isso o .xlsx é escrito direto, e um teste valida o arquivo com o validador oficial do OpenXML.
- **Cancelamento:** se o usuário cancelar ou fechar a aba, o `CancellationToken` interrompe a leitura do banco, e o arquivo temporário é apagado.
- **Próximo passo para milhões de linhas:** exportação em segundo plano. A API responde `202 Accepted`, gera o arquivo numa fila e o front consulta o andamento e baixa quando estiver pronto.

### Front
- **Code splitting por rota** (`React.lazy`): o login não baixa o código da listagem.
- **Cache com React Query:**
  - uma página já vista é servida do cache por 30 s;
  - a próxima página é pré-carregada em segundo plano;
  - a página anterior continua na tela enquanto a nova carrega (`keepPreviousData`).
- **Cancelamento de requisições:** ao trocar de página rápido, a requisição antiga é abortada (`AbortSignal`).
- **Timeout de 20 s** nas chamadas comuns, com mensagem clara. O download do Excel não tem timeout.
- **Exportação com progresso:**
  - fases "Gerando planilha…" → "Baixando 42%";
  - o percentual vem do `Content-Length` lido do stream;
  - botão para cancelar.
- **Busca enquanto digita** com *debounce* de 300 ms: uma requisição quando a pessoa para de digitar, não uma por tecla. A busca fica na URL, junto com página, tamanho e ordem.
- **Paginação para muitos itens:** "Página [ 3 ] de 1.002", com campo para pular direto. Funciona igual com 2 ou 2 mil páginas.

### Estados de tela
| Estado | Como aparece |
|---|---|
| Carregando (1ª vez) | Esqueleto da tabela |
| Atualizando (troca de página, depois de salvar) | Dados anteriores na tela e barra fina no topo, só se demorar mais de 300 ms (não pisca em respostas rápidas) |
| Vazio | Mensagem e botão "Novo produto". O "Exportar Excel" fica desabilitado. |
| Busca sem resultado | "Nenhum produto encontrado" e botão "Limpar busca" |
| Erro | Ícone, mensagem da API em português e botão "Tentar novamente" (com 2 novas tentativas automáticas antes) |
| Sucesso | Aviso (toast) depois de cadastrar, editar, excluir e exportar |
| Salvando / excluindo | Botão com "Salvando…"/"Excluindo…". O modal não fecha por Esc nem por clique fora durante o envio. |
| Cadastro em página, edição em modal | Segue o enunciado ao pé da letra: "Página de cadastro" (`/produtos/novo`, com Nome, Valor, Fechar e Salvar) e "modal" ao clicar num item para editar. Fechar e Salvar voltam para a lista como ela estava (busca, página e ordem). A exclusão pergunta "Realmente deseja excluir este produto?" com os botões Não e Sim. |
| Fechar com alterações não salvas | Esc, clique fora, X ou "Fechar" perguntam "Descartar as alterações?" no rodapé do modal, com "Continuar editando" (focado) e "Descartar". Sem alterações, fecha direto. |
| Produto excluído por outra pessoa (404) | Aviso, fecha o modal e recarrega a lista |
| Produto alterado por outra pessoa (409) | Aviso no modal com o botão "Carregar versão atual" |
| Muitas tentativas de login (429) | Mensagem com o tempo de espera |
| Verificando a sessão (ao abrir) | Indicador de carregamento enquanto o `/api/auth/me` responde |
| Sessão expirada (401) | Desloga e avisa |

## Por que Vite e não Next.js

O enunciado pede React, e as duas opções atendem. Escolhi uma SPA com Vite porque o problema não pede o que o Next oferece de melhor:

| O que o Next resolve bem | Neste projeto |
|---|---|
| SEO e páginas públicas indexáveis (SSR/SSG) | Tudo fica atrás de login. Nenhuma página precisa ser indexada. |
| Primeira pintura rápida de conteúdo vindo do servidor | A primeira carga já é pequena: o login baixa ~105 KB (gzip) e a listagem chega em milissegundos, com esqueleto enquanto carrega. |
| Backend junto com o front (Route Handlers, Server Actions) | O backend é a API .NET, centro do teste. Uma segunda camada de servidor para o mesmo CRUD seria complexidade sem ganho. |
| Server Components para reduzir JavaScript | A tela é quase toda interativa (busca enquanto digita, paginação com cache, modais, download com progresso). Quase tudo seria `'use client'`. |

Com Vite, o front é só arquivo estático: o build leva ~200 ms, roda em qualquer nginx ou CDN e não precisa de um servidor Node em produção.

**Quando eu escolheria Next.js:**
- **Para esconder a API atrás do front (BFF).** Aqui o token já fica num cookie `httpOnly` emitido pela própria API .NET, então o Next não é necessário para isso. Um BFF em Next faria sentido se o front precisasse juntar várias APIs numa chamada, ou se a API não pudesse ficar exposta ao navegador.
- **Com uma vitrine pública de produtos**, onde SEO, links compartilháveis com prévia e SSR/ISR fazem diferença.
- **Se o time já tivesse padronizado em Next** para os outros produtos: consistência pesa mais que preferência.

A migração seria barata. Componentes, hooks do React Query e a camada `lib/` são React puro e iriam como estão. Mudaria o roteamento (React Router → App Router).

## Interface

Painel administrativo sóbrio, no estilo das ferramentas SaaS atuais:
- **Estrutura de aplicação:** barra lateral com a navegação e o usuário (no celular, vira uma barra no topo).
- **Fonte Inter** servida pelo próprio projeto (`@fontsource-variable/inter`), sem depender do Google Fonts, com algarismos tabulares nas colunas de valor e data.
- **Visual neutro:** tons de cinza, bordas de 1 px no lugar de sombras pesadas. O vermelho da marca aparece só no botão principal e no foco.
- **Tabela densa:** linhas de 48 px, busca no topo, data de inclusão e ações por linha. No celular, o nome quebra em até 2 linhas e tocar na linha abre a edição.
- **Teclado:** `/` foca a busca, `Esc` limpa a busca ou fecha o modal, `Enter` salva o formulário. Todos os botões têm nome acessível.

## Testes

| Camada | Ferramenta | O que cobre |
|---|---|---|
| API | xUnit (42 testes) | Regras da entidade, casos de uso (com repositório em memória), concorrência, tempo constante do login, hash do script SQL, .xlsx válido no validador do OpenXML, fuso de Brasília, recusa de chave JWT fraca |
| API + banco | xUnit + `WebApplicationFactory` + Testcontainers (16 testes) | A API inteira em memória contra um SQL Server descartável, criado pelos mesmos scripts de `database/`: cookie `httpOnly`/`SameSite=Strict` e logout, 401 com a mesma mensagem para usuário inexistente e senha errada, CRUD de ponta a ponta, 409 com versão antiga, busca sem acento e ordenação no banco, 400 com campos em camelCase, export .xlsx, health checks, correlation ID, limite de login (429), o login `b2e_api` sem permissão de `DROP TABLE` e a `CHECK` de valor > 0 no banco. Precisa do Docker rodando. |
| Front | Vitest + Testing Library (29 testes) | Campo de moeda, validação do formulário, envio da versão e aviso de 409, página de cadastro (validação, envio e volta para a lista com os filtros), aviso de descartar alterações, paginação, formatação, tooltips, Error Boundary, mensagens de erro da API (inclusive corpo que não é JSON ou vem quebrado) |
| Ponta a ponta | Playwright (3 testes + login) | Cadastrar → buscar → editar → excluir com confirmação; valor zero recusado; sessão: cookie `httpOnly` e `SameSite=Strict`, invisível ao JavaScript, mantida ao recarregar e encerrada no "Sair". O login roda uma vez e é reaproveitado, para não esbarrar no limite de tentativas. Navegador, API e banco de verdade. |
| Acessibilidade | Playwright + axe-core (4 testes) | Login, lista, página de cadastro (com mensagens de validação) e modais de edição e exclusão sem violações WCAG 2.1 A/AA. Achou e corrigiu: contraste de textos e ícones abaixo de 4,5:1. |

A **CI** (`.github/workflows/ci.yml`) roda os três a cada push: build e testes da API, verificação de formatação (`dotnet format`), lint e formatação do front (`biome ci`), testes + build do front, e o Playwright contra o projeto inteiro subido com `docker compose`.

## Escalabilidade

- **A API não guarda estado.** A sessão está no JWT e os arquivos temporários do Excel duram só a requisição, então dá para rodar várias instâncias atrás de um balanceador. Duas coisas mudariam: o contador do limite de login iria para um lugar compartilhado (Redis), e o IP real viria do `X-Forwarded-For`.
- **Health checks separados:**
  - `/health/live` responde se o processo está de pé, sem tocar no banco. Se falhar, o orquestrador reinicia o container.
  - `/health/ready` também testa o banco. Se falhar, o balanceador para de mandar tráfego para a instância, sem reiniciá-la: um banco fora do ar não se resolve reiniciando a API.
- **Paginação profunda:** `OFFSET` fica mais lento quanto mais longe a página (o banco percorre as linhas anteriores). Com milhões de linhas, eu trocaria por paginação por cursor (*keyset*: `WHERE Nome > @ultimoNome`).
- **Leitura pesada:** réplica de leitura do SQL Server e cache com `ETag` nas listagens.

## Trade-offs conscientes

- **É mais estrutura do que um CRUD de duas tabelas exige.** Escolhi demonstrar a organização que escala, como o teste pedia. Num CRUD pequeno de verdade, um projeto só com Minimal APIs resolveria.
- **Repositório sobre o EF Core é discutível**, porque o `DbContext` já implementa os padrões Repository e Unit of Work. Mantive a camada para deixar o Domain independente do EF e facilitar os testes.
- **Alternativas válidas:** Vertical Slice Architecture (organizar por feature), CQRS com MediatR e Minimal APIs.
- **"Não encontrado" como `bool`/`null`.** É simples e suficiente aqui. Com mais casos de erro, eu usaria um Result Pattern.

## O que mudaria em produção

**Segurança**
- Chave do JWT e senha do banco em variáveis de ambiente ou num cofre (Azure Key Vault, AWS Secrets Manager), fora do `appsettings.json`.
- HTTPS obrigatório com HSTS (os cabeçalhos de segurança e a CSP já estão no nginx; o cookie já ganha `Secure` sob HTTPS).
- Token de acesso curto + refresh token rotativo, com revogação no servidor no "Sair".
- Log de auditoria: quem criou, alterou ou excluiu cada produto.

**Dados**
- Migrações versionadas com DbUp ou Flyway, no lugar de scripts rodados à mão.
- Exclusão lógica (`Excluido`/`DataExclusao`) se o negócio precisar de histórico.
- `Idempotency-Key` no `POST` contra cadastro duplicado.

**Operação**
- Envio dos logs (que já saem em JSON com correlation ID) para um agregador, e tracing distribuído com OpenTelemetry.
- Versionamento da API (`/api/v1`).
- Tipos do front gerados a partir do OpenAPI da API, em vez de escritos à mão.

**Volume**
- Exportação assíncrona em fila para milhões de linhas (`202 Accepted` + consulta do andamento).
- Paginação por cursor e Full-Text Search na busca.
