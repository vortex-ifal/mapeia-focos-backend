# Diagrama de Casos de Uso — Mapeia Focos

> Diagrama de casos de uso gerado com base nas funcionalidades expostas pelos controllers em `src/controllers/`, no catálogo de rotas (`docs/02-catalogo-de-rotas.md`) e nas roles de acesso (`@Public()` e `@Roles(...)`).

## Atores (Perfis de Acesso)

| Ator | Role na API | Descrição |
| :--- | :--- | :--- |
| **Visitante** | `Pública` (`@Public()`) | Usuário não autenticado. Pode cadastrar conta de cidadão, autenticar-se e consultar informações públicas (protocolo e mapa de calor). |
| **Cidadão** | `citizen` | Morador autenticado. Registra ocorrências com mídias, acompanha suas próprias denúncias e gerencia seu perfil/senha. |
| **Agente de Endemias** | `agent` | Profissional de campo autenticado. Registra ocorrências, consulta seu painel/fila de trabalho e realiza vistorias (rascunho e conclusão). |
| **Gestor** | `manager` | Coordenador/administrador autenticado. Realiza triagem, despacho de ocorrências, gestão de equipe/territórios e análise de indicadores/relatórios. |

> **Nota de acesso:** Todos os perfis autenticados (`citizen`, `agent` e `manager`) herdam o acesso às rotas públicas do ator **Visitante** (exceto o fluxo de autocadastro, voltado a novos cidadãos).

---

## Diagrama de Casos de Uso

> Sintaxe Mermaid `usecase-beta` (Mermaid 12.0.0+), conforme a [documentação oficial](https://mermaid.js.org/syntax/usecase.html).

```mermaid
usecase-beta
    direction LR

    %% ── Atores ───────────────────────────────────────────────
    actor Visitor("Visitante - Pública")
    actor Citizen("Cidadão - citizen")
    actor Agent("Agente de Endemias - agent")
    actor Manager("Gestor - manager")

    %% ── Fronteiras de Sistema (Domínios da API) ──────────────
    systemBoundary Publico["Acesso Público e Autenticação"]
        UC01("UC01: Cadastrar conta de cidadão")
        UC02("UC02: Autenticar-se / Login")
        UC03("UC03: Consultar ocorrência por protocolo")
        UC04("UC04: Visualizar mapa de calor")
    end

    systemBoundary ContaCidadao["Conta do Cidadão"]
        UC05("UC05: Consultar perfil")
        UC06("UC06: Atualizar nome de exibição")
        UC07("UC07: Alterar senha")
        UC08("UC08: Listar próprias ocorrências")
    end

    systemBoundary Ocorrencias["Registro e Consulta de Ocorrências"]
        UC09("UC09: Registrar nova ocorrência")
        UC10("UC10: Enviar mídias da ocorrência")
        UC11("UC11: Consultar detalhes da ocorrência")
        UC12("UC12: Consultar contexto territorial")
    end

    systemBoundary CampoVistorias["Operação de Campo e Vistorias"]
        UC13("UC13: Consultar resumo diário")
        UC14("UC14: Consultar lista de trabalho")
        UC15("UC15: Salvar/consultar rascunho de vistoria")
        UC16("UC16: Concluir vistoria em campo")
        UC17("UC17: Listar vistorias da ocorrência")
    end

    systemBoundary Triagem["Triagem e Gestão de Ocorrências"]
        UC18("UC18: Listar e filtrar ocorrências")
        UC19("UC19: Atualizar status da ocorrência")
        UC20("UC20: Definir prioridade")
        UC21("UC21: Despachar ou reatribuir a agente")
        UC22("UC22: Arquivar ou restaurar ocorrência")
        UC23("UC23: Consultar linha do tempo")
    end

    systemBoundary Equipe["Gestão de Equipe e Territórios"]
        UC24("UC24: Listar equipe e carga de agentes")
        UC25("UC25: Consultar detalhes de profissional")
        UC26("UC26: Listar territórios de atuação")
        UC27("UC27: Provisionar conta de profissional")
        UC28("UC28: Atualizar profissional, role e território")
        UC29("UC29: Desativar conta de profissional")
    end

    systemBoundary Relatorios["Indicadores e Relatórios"]
        UC30("UC30: Consultar indicadores e KPIs")
        UC31("UC31: Pré-visualizar relatório")
        UC32("UC32: Exportar relatório PDF/CSV")
    end

    %% ── Generalização de Atores ──────────────────────────────
    Citizen --|> Visitor
    Agent --|> Visitor
    Manager --|> Visitor

    %% ── Associações: Visitante ───────────────────────────────
    Visitor --> UC01
    Visitor --> UC02
    Visitor --> UC03
    Visitor --> UC04

    %% ── Associações: Cidadão ─────────────────────────────────
    Citizen --> UC05
    Citizen --> UC06
    Citizen --> UC07
    Citizen --> UC08
    Citizen --> UC09
    Citizen --> UC10
    Citizen --> UC11

    %% ── Associações: Agente ──────────────────────────────────
    Agent --> UC09
    Agent --> UC10
    Agent --> UC11
    Agent --> UC12
    Agent --> UC13
    Agent --> UC14
    Agent --> UC15
    Agent --> UC16
    Agent --> UC17

    %% ── Associações: Gestor ──────────────────────────────────
    Manager --> UC11
    Manager --> UC12
    Manager --> UC17
    Manager --> UC18
    Manager --> UC19
    Manager --> UC20
    Manager --> UC21
    Manager --> UC22
    Manager --> UC23
    Manager --> UC24
    Manager --> UC25
    Manager --> UC26
    Manager --> UC27
    Manager --> UC28
    Manager --> UC29
    Manager --> UC30
    Manager --> UC31
    Manager --> UC32

    %% ── Relacionamentos entre Casos de Uso ───────────────────
    UC10 ..> : extend UC09
    UC15 ..> : extend UC16
    UC21 ..> : include UC24
    UC32 ..> : extend UC31
```

---

## Matriz de Rastreabilidade (Casos de Uso x Endpoints)

### Acesso Público e Autenticação

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC01** — Cadastrar conta de cidadão | `Pública` | `POST /auth/register` | Cria conta padrão com role `citizen` |
| **UC02** — Autenticar-se / Login | `Pública` | `POST /auth/login` | Emite token JWT para `citizen`, `agent` ou `manager` |
| **UC03** — Consultar ocorrência por protocolo | `Pública` | `GET /occurrences/protocol/:protocol` | Retorna status público por protocolo de 5 caracteres |
| **UC04** — Visualizar mapa de calor | `Pública` | `GET /occurrences/heatmap` | Retorna coordenadas de risco para visualização pública |

### Conta do Cidadão

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC05** — Consultar perfil | `citizen` | `GET /users/profile` | Retorna nome e e-mail do cidadão autenticado |
| **UC06** — Atualizar nome de exibição | `citizen` | `PATCH /users/profile` | Altera exclusivamente o nome do cidadão |
| **UC07** — Alterar senha | `citizen` | `PATCH /users/password` | Atualiza a senha do cidadão autenticado |
| **UC08** — Listar próprias ocorrências | `citizen` | `GET /users/occurrences` | Listagem paginada das ocorrências criadas pelo cidadão |

### Registro e Consulta de Ocorrências

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC09** — Registrar nova ocorrência | `citizen`, `agent` | `POST /occurrences` | Registra foco de vetor e gera protocolo |
| **UC10** — Enviar mídias da ocorrência | `citizen`, `agent` | `POST /occurrences/:id/media` | Upload multipart de fotos/vídeos no storage |
| **UC11** — Consultar detalhes da ocorrência | `citizen`, `agent`, `manager` | `GET /occurrences/:id` | Restrito ao autor (`citizen`), ao responsável (`agent`) ou irrestrito (`manager`) |
| **UC12** — Consultar contexto territorial | `agent`, `manager` | `GET /occurrences/:id/territorial-context` | Retorna contexto geográfico/territorial da ocorrência |

### Operação de Campo e Vistorias

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC13** — Consultar resumo diário | `agent` | `GET /agents/dashboard` | Métricas e resumo do dia do agente autenticado |
| **UC14** — Consultar lista de trabalho | `agent` | `GET /agents/occurrences` | Fila de ocorrências atribuídas ao agente |
| **UC15** — Salvar/consultar rascunho de vistoria | `agent` | `PUT /occurrences/:id/inspections/draft`<br/>`GET /occurrences/:id/inspections/draft` | Persistência parcial antes da conclusão em campo |
| **UC16** — Concluir vistoria em campo | `agent` | `POST /occurrences/:id/inspections` | Idempotente (`clientRequestId`) com timestamp de campo (`performedAt`) e transição automática de status |
| **UC17** — Listar vistorias da ocorrência | `agent`, `manager` | `GET /occurrences/:id/inspections` | Histórico de vistorias realizadas na ocorrência |

### Triagem e Gestão de Ocorrências

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC18** — Listar e filtrar ocorrências | `manager` | `GET /occurrences` | Paginação e filtros operacionais |
| **UC19** — Atualizar status da ocorrência | `manager` | `PATCH /occurrences/:id/status` | Transição manual de status |
| **UC20** — Definir prioridade | `manager` | `PATCH /occurrences/:id/priority` | Classificação (`low`, `medium`, `high`) |
| **UC21** — Despachar ou reatribuir a agente | `manager` | `PATCH /occurrences/:id/assign` | Atribui ocorrências (`accepted` ou `pending_rescheduling`) a um agente |
| **UC22** — Arquivar ou restaurar ocorrência | `manager` | `PATCH /occurrences/:id/archive`<br/>`PATCH /occurrences/:id/restore` | Arquivamento lógico e restauração |
| **UC23** — Consultar linha do tempo | `manager` | `GET /occurrences/:id/history` | Eventos e transições registradas da ocorrência |

### Gestão de Equipe e Territórios

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC24** — Listar equipe e carga de agentes | `manager` | `GET /team`<br/>`GET /agents` | Lista profissionais, território e tarefas em andamento |
| **UC25** — Consultar detalhes de profissional | `manager` | `GET /team/:id` | Dados do membro, território e atribuições atuais |
| **UC26** — Listar territórios de atuação | `manager` | `GET /team/territories` | Bairros de Arapiraca disponíveis para vinculação de agentes |
| **UC27** — Provisionar conta de profissional | `manager` | `POST /team` | Cria conta interna `agent` (com `territoryId`) ou `manager` |
| **UC28** — Atualizar profissional, role e território | `manager` | `PATCH /team/:id` | Atualiza dados cadastrais, nível de acesso e território |
| **UC29** — Desativar conta de profissional | `manager` | `PATCH /team/:id/deactivate` | Desativação lógica (`isActive = false`) preservando histórico |

### Indicadores e Relatórios

| Caso de Uso | Roles | Endpoints | Observações |
| :--- | :--- | :--- | :--- |
| **UC30** — Consultar indicadores e KPIs | `manager` | `GET /indicators` | KPIs, evolução semanal e distribuição territorial por bairro |
| **UC31** — Pré-visualizar relatório | `manager` | `POST /reports/preview` | Sumário e distribuição por status conforme filtros |
| **UC32** — Exportar relatório PDF/CSV | `manager` | `POST /reports/export` | Exportação com limite de 10.000 ocorrências |
