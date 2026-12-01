# Diretrizes e Padrões do Backend (Mapeia Focos)

Você está trabalhando no backend do sistema **Mapeia Focos**. Siga rigorosamente as regras abaixo ao ler, refatorar ou escrever código neste repositório.

## 1. Stack e Ferramentas
- **Framework:** NestJS (Node.js) com TypeScript.
- **ORM:** Drizzle ORM integrado ao PostgreSQL.
- **Storage:** Cloudflare R2 (API S3) via `infra/storage`.
- **Validação:** `class-validator` / `class-transformer` (na camada de DTOs).

## 2. Padrão Arquitetural (Clean Architecture + MVC)
A estrutura de pastas (`src/`) segue uma organização em primeiro nível rigorosa. Cada camada tem uma responsabilidade estrita:

1. **`controllers/`**:
   - Rotas HTTP, Guards (`@Roles`, `@CurrentUser`), recepção de DTOs e conversão via Mappers.
   - **Tratamento de Bad Request:** `BadRequestException` pertence exclusivamente a esta camada (ou validações via Pipes). Se uma requisição possui dados malformados ou inválidos de entrada, o erro deve ser disparado aqui.
   - **Regra:** Nunca inclua regras de negócio ou chamadas ao banco nesta camada.

2. **`services/`**:
   - Orquestração de casos de uso **centralizados por entidade** (um único service contém todos os métodos da entidade, ex: `occurrence.service.ts`).
   - **Tipagem estrita:** Services **só podem receber e retornar Entidades, Read Models ou Filtros/Tipos** de domínio (nunca recebem nem retornam DTOs ou schemas de persistência diretamente).
   - **Tratamento de Exceções:** Services **NUNCA** devem lançar `BadRequestException` (conceito de transporte/entrada HTTP). Services lançam:
     - Exceções de negócio/domínio: `ConflictException`, `NotFoundException`, `ForbiddenException`, `UnprocessableEntityException`.
     - Exceções de infraestrutura/sistema: `InternalServerErrorException` (para falhas internas ou inconsistência de dados mestres).

3. **`entities/`**: O coração do domínio. Classes TypeScript puras, organizadas em subpastas por entidade (ex: `user/`, `occurrence/`). Cada entidade possui:
   - `*.entity.ts`: A classe de domínio (Write Model) sem decorators de infra.
   - `*.props.ts`: As interfaces/tipos da entidade.
   - `*.builder.ts`: Pattern Builder obrigatório para instanciar a entidade com validação.
   - **`read-models/` (Modelos de Leitura - CQRS Pragmático):**
     - Interfaces TypeScript puras para projeções exclusivas de consulta (ex.: `OccurrenceStatusReadModel`).
     - **Finalidade:** Otimizar performance de queries de leitura (evitando hidratação pesada do agregado completo) e prevenir vazamento de dados sensíveis (*data leakage*).
     - **Regra:** Devem ser exportadas via `index.ts` da subpasta `read-models/` e pelo barrel export da entidade.
   - **`filters/` (Filtros de Domínio):**
     - Interfaces TypeScript puras para critérios de busca, listagem e filtros de entidades (ex.: `ListOccurrencesFilters`).
     - **Finalidade:** Encapsular critérios de consulta em um único objeto de domínio, estabilizar as assinaturas de Services e Repositórios (eliminando múltiplos parâmetros soltos) e impedir que a camada de negócio conheça os DTOs de transporte HTTP.
     - **Uso no Controller:** O Controller recebe o Query DTO validado e instancia explicitamente o objeto tipado de filtro de domínio antes de passá-lo ao Service (ex.: `const filters: ListOccurrencesFilters = { ... };`).
     - **Regra:** Devem residir na subpasta `filters/` da entidade e ser exportadas via `index.ts` da subpasta e pelo barrel export da entidade.
4. **`dtos/`**: Objetos de transferência de dados com validação (`class-validator`) e documentação Swagger (`@ApiProperty`).
   - **Estruturação Obrigatória (`request/` e `response/`):** Em cada módulo ou subpasta de entidade (ex.: `dtos/occurrences/`, `dtos/common/`), os DTOs **DEVEM ser estritamente separados** em duas subpastas:
     - `request/`: Contém DTOs de entrada enviados pelo cliente HTTP (payloads de `@Body()`, `@Query()` e `@Param()`, como parâmetros de rota, filtros e comandos de criação/atualização).
     - `response/`: Contém DTOs de saída retornados pela API (payloads serializados das respostas HTTP).
   - **DTOs Genéricos / Compartilhados:** Parâmetros ou respostas comuns a várias entidades (ex.: `uuid-param.dto.ts`, `created-response.dto.ts`) devem residir em `dtos/common/request/` e `dtos/common/response/`.
   - **Regra de Barrels:** Tanto `request/` quanto `response/` devem conter seus próprios arquivos `index.ts`, e a raiz da subpasta da entidade deve re-exportá-los através do seu `index.ts`.
5. **`mappers/`**: Transformação bidirecional de dados. Toda conversão passa por eles:
   - `toDomainFromDto()`: DTO -> Entity
   - `toDto()`: Entity / Read Model -> DTO
   - `toPersistence()`: Entity -> Drizzle Schema Insert
   - `toDomainFromPersistence()`: Drizzle Schema Select -> Entity
6. **`repositories/`**: Isolamento das queries SQL usando Drizzle ORM.
7. **`infra/database/schema/`**: Onde os schemas do Drizzle (Tabelas do Postgres) são declarados. Consulte sempre o Diagrama ER em `docs/01-diagrama-entidade-relacionamento.md` como referência oficial da modelagem.
   - **Atualização Obrigatória do DER:** Sempre que o banco de dados for alterado (criação/remoção de tabelas, adição/alteração de colunas, novos enums SQL, constraints ou relacionamentos), o Diagrama ER em `docs/01-diagrama-entidade-relacionamento.md` **DEVE ser obrigatoriamente atualizado** para manter o modelo visual rigorosamente sincronizado com a persistência.
   - **Boas Práticas de Migrations:** Ao gerar novas migrações, **sempre utilize a flag `--name`** com um nome descritivo em `snake_case` (ex: `pnpm db:generate --name create_occurrences_table` ou `pnpm db:generate --name add_status_to_occurrences`). Garanta migrações atômicas e revise os arquivos SQL em `drizzle/`.
   - **Idempotência de Seeds (Sem TRUNCATE):** A implementação de seeds **NUNCA deve utilizar `TRUNCATE`** ou apagar dados existentes das tabelas. Utilize sempre operações de Upsert idempotentes (`onConflictDoNothing` ou `onConflictDoUpdate`) para que possam ser executadas com segurança em deploys/pre-steps sem perda de dados de teste ou produção.
8. **`modules/`**: Módulos do NestJS para agrupar Controllers, Services e Repositories (Injeção de Dependências). O `app.module.ts` deve importar os módulos dessa pasta.

## 3. Regra Mandatória: Barrel Exports (`index.ts`)
- **Toda pasta e subpasta do projeto DEVE ter um `index.ts`.**
- **Clean Imports:** Ao importar classes/tipos de outras camadas, **sempre importe da pasta**, nunca do arquivo específico.
  - ❌ Errado: `import { UserEntity } from '../entities/user/user.entity'`
  - ✅ Correto: `import { UserEntity } from '../entities'`

## 4. Regras de Negócio e Domínio (Invariantes)
- **Não implemente testes:** Testes não serão desenvolvidos nesta fase. Não gere ou modifique arquivos `.spec.ts` ou `.e2e-spec.ts`.

## 5. Convenções de Código
- Utilize **Inglês** para nomes de variáveis, métodos, classes, entidades e rotas da API (ex: `OccurrenceEntity`, `UserRepository`, `GET /api/occurrences/protocol/:protocol`).
- Utilize **`kebab-case`** para os arquivos TypeScript (ex: `occurrence.entity.ts`, `create-occurrence.dto.ts`).
- **Padrão de Casing (JSON vs. Banco de Dados):**
  - **Payloads JSON (DTOs / Read Models):** Utilize estritamente **`camelCase`** para todas as propriedades expostas em requests e responses da API (ex: `statusKey`, `statusName`, `createdAt`, `userId`).
  - **Banco de Dados (PostgreSQL / Drizzle Schema):** Utilize estritamente **`snake_case`** para nomes de tabelas, colunas e enums SQL (ex: `created_at`, `status_id`, `situation_type`).
- **Idioma das Mensagens e Documentação (PT-BR):**
  - **Documentação Swagger / OpenAPI:** Toda a documentação dos endpoints, sumários (`summary`), descrições (`description`) e exemplos (`example`) nos decorators (`@ApiOperation`, `@ApiResponse`, `@ApiProperty`, etc.) **DEVE ser estritamente em Português (PT-BR)**.
  - **Mensagens de Validação e Erros de Bad Request:** Todas as mensagens de erro disparadas por DTOs (`class-validator`), Pipes e `BadRequestException` **DEVEM ser estritamente em Português (PT-BR)** (ex.: `'O protocolo deve conter exatamente 5 caracteres alfanuméricos'`).
- Priorize a tipagem explícita nos retornos de funções.

## 6. Documentação e Referências
- **Diagrama ER (DER):** O modelo relacional oficial do banco de dados (tabelas, colunas, enums e relacionamentos) está documentado em `docs/01-diagrama-entidade-relacionamento.md`. **Sempre que o banco for alterado, o DER deve ser atualizado obrigatoriamente.**
- **Catálogo de Rotas da API:** A referência oficial de endpoints, parâmetros e `@Roles` está documentada em `docs/02-catalogo-de-rotas.md`. **Sempre que rotas, parâmetros ou permissões forem adicionados ou alterados em `src/controllers/`, este documento deve ser atualizado obrigatoriamente.**

## 7. Controle de Versão (Git)
- **Não faça commits nem altere a staging area (`git add`, `git reset`, `git restore --staged`) sem que seja explicitamente solicitado pelo usuário.** Preserve intactos os arquivos já colocados em staging pelo usuário e aguarde autorização antes de criar qualquer commit.
- **Pull Requests (PRs):** Sempre que o usuário pedir para criar ou redigir um PR, leia e siga obrigatoriamente o template em `.github/pull_request_template.md`.
