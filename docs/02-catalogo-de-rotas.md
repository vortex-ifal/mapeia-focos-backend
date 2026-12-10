# Catálogo de Rotas da API

Referência dos endpoints expostos pelos controllers em `src/controllers/`, agrupados pela tag do Swagger (`@ApiTags`).

- Rotas marcadas com **`Pública`** (`@Public()`) não exigem autenticação JWT.
- As demais rotas exigem token JWT válido e autorização conforme os perfis listados em `@Roles(...)`.

---

## Auth

| Método HTTP | Path | Parâmetros | Roles | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Body: `CreateUserDto` | Pública | Cadastrar um novo usuário |
| `POST` | `/auth/login` | Body: `LoginRequestDto` | Pública | Autenticar usuário e emitir token JWT |

---

## Occurrences

| Método HTTP | Path | Parâmetros | Roles | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/occurrences` | Body: `CreateOccurrenceDto` | `citizen`, `agent` | Registrar uma nova ocorrência ou foco de vetor |
| `GET` | `/occurrences` | Query: `FindAllOccurrencesQueryDto` | `manager` | Listar ocorrências com paginação e filtros |
| `GET` | `/occurrences/protocol/:protocol` | Path: `protocol` (`ProtocolParamDto`) | Pública | Consultar status de ocorrência por protocolo |
| `GET` | `/occurrences/heatmap` | — | Pública | Coordenadas para mapa de calor de risco |
| `GET` | `/occurrences/:id/territorial-context` | Path: `id` (`UuidParamDto`), Query: `TerritorialContextQueryDto` | `manager`, `agent` | Contexto territorial de uma ocorrência |
| `GET` | `/occurrences/:id` | Path: `id` (`UuidParamDto`) | `manager`, `agent`, `citizen` | Buscar detalhes de uma ocorrência por ID com mídias e linha do tempo (restrito ao dono para `citizen` e ao responsável para `agent`) |
| `POST` | `/occurrences/:id/media` | Path: `id` (`UuidParamDto`), Multipart: `files` | `citizen`, `agent` | Fazer upload de mídias para uma ocorrência |
| `PATCH` | `/occurrences/:id/status` | Path: `id` (`UuidParamDto`), Body: `UpdateOccurrenceStatusDto` | `manager` | Atualizar status de uma ocorrência |
| `PATCH` | `/occurrences/:id/archive` | Path: `id` (`UuidParamDto`) | `manager` | Arquivar uma ocorrência |
| `PATCH` | `/occurrences/:id/restore` | Path: `id` (`UuidParamDto`) | `manager` | Restaurar uma ocorrência arquivada |
| `PATCH` | `/occurrences/:id/priority` | Path: `id` (`UuidParamDto`), Body: `UpdateOccurrencePriorityDto` | `manager` | Definir prioridade de uma ocorrência |
| `PATCH` | `/occurrences/:id/assign` | Path: `id` (`UuidParamDto`), Body: `AssignOccurrenceDto` | `manager` | Despachar ou reatribuir ocorrência (`accepted` ou `pending_rescheduling`) para um agente |
| `GET` | `/occurrences/:id/history` | Path: `id` (`UuidParamDto`) | `manager` | Consultar linha do tempo de uma ocorrência |
| `PUT` | `/occurrences/:id/inspections/draft` | Path: `id` (`UuidParamDto`), Body: `SaveInspectionDraftDto` | `agent` | Salvar ou atualizar rascunho de vistoria |
| `GET` | `/occurrences/:id/inspections/draft` | Path: `id` (`UuidParamDto`) | `agent` | Consultar rascunho de vistoria do agente |
| `POST` | `/occurrences/:id/inspections` | Path: `id` (`UuidParamDto`), Body: `CompleteInspectionDto` (`clientRequestId`, `performedAt`) | `agent` | Concluir vistoria de forma idempotente com timestamp de campo (`focus_eliminated` → `resolved`; pendências → `pending_rescheduling`; `larvicide_applied` mantém `forwarded_for_inspection`) |
| `GET` | `/occurrences/:id/inspections` | Path: `id` (`UuidParamDto`) | `agent`, `manager` | Listar vistorias de uma ocorrência |

---

## Agents

| Método HTTP | Path | Parâmetros | Roles | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/agents/occurrences` | Query: `AgentWorklistQueryDto` | `agent` | Lista de trabalho do agente |
| `GET` | `/agents/dashboard` | — | `agent` | Resumo diário do agente |
| `GET` | `/agents` | — | `manager` | Listar agentes, território de atuação e suas tarefas em andamento |

---

## Reports

| Método HTTP | Path | Parâmetros | Roles | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/indicators` | Query: `ReportQueryDto` (`region` filtra por UUID ou nome em `territories`) | `manager` | Consultar KPIs, evolução semanal e distribuição territorial por bairro |
| `POST` | `/reports/preview` | Body: `ReportQueryDto` (`region` filtra por UUID ou nome em `territories`) | `manager` | Pré-visualizar o sumário e a distribuição por status |
| `POST` | `/reports/export` | Body: `ExportReportDto` (`region` filtra por UUID ou nome em `territories`) | `manager` | Exportar o relatório em PDF ou CSV (limite de 10.000 ocorrências; excedido retorna `422`) |

---

## Users

| Método HTTP | Path | Parâmetros | Roles | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/users/occurrences` | Query: `PaginationQueryDto` | `citizen` | Listar ocorrências do cidadão autenticado |
| `GET` | `/users/profile` | — | `citizen` | Consultar perfil do cidadão autenticado (nome e e-mail) |
| `PATCH` | `/users/profile` | Body: `UpdateUserProfileDto` | `citizen` | Atualizar exclusivamente o nome de exibição do cidadão autenticado |
| `PATCH` | `/users/password` | Body: `UpdateUserPasswordDto` | `citizen` | Alterar senha do cidadão autenticado |

---

## Team

| Método HTTP | Path | Parâmetros | Roles | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/team` | Query: `ListTeamMembersQueryDto` | `manager` | Listar profissionais da equipe (ativos e desativados) com paginação, busca, território de atuação e contagem de tarefas ativas |
| `GET` | `/team/territories` | — | `manager` | Listar territórios de atuação (bairros de Arapiraca) disponíveis para vinculação de agentes, ordenados alfabeticamente |
| `GET` | `/team/:id` | Param: `UuidParamDto` | `manager` | Consultar detalhes completos de um profissional da equipe (incluindo território de atuação) e suas atribuições atuais em andamento |
| `POST` | `/team` | Body: `CreateTeamMemberDto` | `manager` | Provisionar nova conta interna de profissional da equipe (`agent` com `territoryId` obrigatório, ou `manager` sem `territoryId`) |
| `PATCH` | `/team/:id` | Param: `UuidParamDto`, Body: `UpdateTeamMemberDto` | `manager` | Atualizar dados cadastrais (`name`, `email`, `password`), nível de acesso (`agent` ou `manager`) e território de atuação (`territoryId`, apenas para `agent`) |
| `PATCH` | `/team/:id/deactivate` | Param: `UuidParamDto` | `manager` | Desativar logicamente a conta de um profissional da equipe (`isActive = false`) preservando o histórico operacional |
