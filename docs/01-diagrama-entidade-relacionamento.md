# DER — Mapeia Focos

> Diagrama de Entidade-Relacionamento gerado com base nos requisitos (RF01–RF21), histórias de usuário (US01–US14) e priorização MoSCoW.
> **Escopo:** Must Have (M) + Should Have (S)
> **Convenção:** Inglês, snake_case

```mermaid
erDiagram

    ROLE["ROLE (Perfil)"] {
        uuid id PK
        string name UK
    }

    OCCURRENCE_STATUS["OCCURRENCE_STATUS (Status de Ocorrência)"] {
        uuid id PK
        string name
        string key UK
    }

    USER["USER (Usuário)"] {
        uuid id PK
        string name
        string cpf UK "Hash HMAC-SHA256 (64 chars)"
        string email UK
        string password_hash
        uuid role_id FK
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    OCCURRENCE["OCCURRENCE (Ocorrência)"] {
        uuid id PK
        string protocol UK
        string description
        string address
        string situation_type
        decimal latitude
        decimal longitude
        uuid status_id FK
        enum priority "low | medium | high"
        boolean is_active
        timestamp archived_at
        uuid user_id FK
        uuid location_id FK
        uuid property_id FK
        timestamp created_at
        timestamp updated_at
    }

    LOCATION["LOCATION (Localização)"] {
        uuid id PK
        decimal latitude
        decimal longitude
        string address
        string neighborhood
        string city
        string state
        enum source "gps | manual"
        timestamp created_at
    }

    PROPERTY["PROPERTY (Imóvel)"] {
        uuid id PK
        string address
        string neighborhood
        string city
        string state
        string complement
        decimal latitude
        decimal longitude
        timestamp created_at
        timestamp updated_at
    }

    MEDIA["MEDIA (Mídia)"] {
        uuid id PK
        uuid occurrence_id FK
        string storage_key
        enum type "photo | video"
        string mime_type
        bigint file_size_bytes
        boolean is_public
        timestamp uploaded_at
    }

    TRIAGE["TRIAGE (Triagem)"] {
        uuid id PK
        uuid occurrence_id FK
        uuid manager_id FK
        enum decision "validated | discarded"
        string notes
        timestamp decided_at
    }

    ASSIGNMENT["ASSIGNMENT (Atribuição)"] {
        uuid id PK
        uuid occurrence_id FK
        uuid agent_id FK
        uuid assigned_by_manager_id FK
        timestamp assigned_at
        string notes
    }

    INSPECTION["INSPECTION (Vistoria)"] {
        uuid id PK
        uuid occurrence_id FK
        uuid agent_id FK
        enum status "draft | completed"
        string condition
        string actions_taken
        string notes
        enum result "focus_eliminated | larvicide_applied | property_closed | resident_refused | abandoned_property | return_required"
        timestamp inspected_at
    }

    STATUS_HISTORY["STATUS_HISTORY (Histórico de Status)"] {
        uuid occurrence_id PK, FK
        timestamp changed_at PK
        uuid changed_by_user_id FK
        uuid previous_status_id FK
        uuid new_status_id FK
    }

    OCCURRENCE_EVENT["OCCURRENCE_EVENT (Catálogo de Eventos)"] {
        uuid id PK
        string key UK
        string description
    }

    OCCURRENCE_HISTORY["OCCURRENCE_HISTORY (Linha do Tempo de Ocorrência)"] {
        uuid id PK
        uuid occurrence_id FK
        uuid event_id FK
        uuid user_id FK
        timestamp created_at
    }

    NOTIFICATION["NOTIFICATION (Notificação)"] {
        uuid id PK
        uuid recipient_user_id FK
        uuid occurrence_id FK
        string title
        string message
        enum type "status_update | assignment | inspection_result | reminder"
        boolean is_read
        timestamp sent_at
        timestamp read_at
    }

    %% ── Relacionamentos ──────────────────────────────────────
    ROLE ||--o{ USER                : "defines permissions for"
    OCCURRENCE_STATUS ||--o{ OCCURRENCE : "classifies"

    USER ||--o{ OCCURRENCE          : "reports (citizen)"
    LOCATION ||--|| OCCURRENCE      : "locates"
    PROPERTY ||--o{ OCCURRENCE      : "is subject of"

    OCCURRENCE ||--o{ MEDIA         : "has"
    OCCURRENCE ||--o| TRIAGE        : "goes through"
    OCCURRENCE ||--o{ ASSIGNMENT    : "is assigned via"
    OCCURRENCE ||--o{ INSPECTION    : "results in"
    OCCURRENCE ||--o{ STATUS_HISTORY : "tracks changes"
    OCCURRENCE ||--o{ OCCURRENCE_HISTORY : "tracks timeline in"
    OCCURRENCE_EVENT ||--o{ OCCURRENCE_HISTORY : "categorizes"
    OCCURRENCE_STATUS ||--o{ STATUS_HISTORY : "referenced as previous_status"
    OCCURRENCE_STATUS ||--o{ STATUS_HISTORY : "referenced as new_status"
    OCCURRENCE ||--o{ NOTIFICATION  : "triggers"

    USER ||--o{ TRIAGE              : "decides (manager)"
    USER ||--o{ ASSIGNMENT          : "assigns (manager)"
    USER ||--o{ ASSIGNMENT          : "receives (agent)"
    USER ||--o{ INSPECTION          : "performs (agent)"
    USER ||--o{ STATUS_HISTORY      : "changes"
    USER ||--o{ OCCURRENCE_HISTORY  : "authors"
    USER ||--o{ NOTIFICATION        : "receives"
```

---

## Decisões de Modelagem

| Decisão | Escolha |
|---|---|
| Perfis de usuário | Tabela `ROLE` relacional com `name` único (`citizen`, `agent`, `manager`), vinculada à tabela `USER` via `role_id` |
| Status de ocorrência | Tabela `OCCURRENCE_STATUS` relacional com `key` única em inglês (`registered`, `under_review`, `rejected`, `accepted`, `forwarded_for_inspection`, `resolved`, `pending_rescheduling`) e `name` descritivo |
| Prioridade de ocorrência | Coluna `priority` na tabela `OCCURRENCE` com tipo ENUM nativo (`low`, `medium`, `high`), preenchida pelo gestor após a validação da ocorrência |
| Código de protocolo | Coluna `protocol` única (`varchar(5)`) gerada exclusivamente pelo backend para consulta pública sem autenticação |
| Arquivamento administrativo | Coluna nullable `archived_at` na tabela `OCCURRENCE`, separada do fluxo de status e de `is_active` |
| Imóvel | Entidade `PROPERTY` separada (suporta histórico futuro — RF17) |
| Vistoria | Entidade `INSPECTION` própria com resultado e pendência |
| Status | Entidade/tabela `STATUS_HISTORY` para auditoria de mudanças com chave primária composta `(occurrence_id, changed_at)`, vinculando `previous_status_id` e `new_status_id` a `OCCURRENCE_STATUS` |
| Linha do tempo | Entidades `OCCURRENCE_EVENT` (catálogo mestre de ações com `key` única e `description`) e `OCCURRENCE_HISTORY` (registro imutável de eventos vinculados à ocorrência e ao usuário autor) |
| Mídias | Entidade `MEDIA` separada com `storage_key` e flag `is_public` (privacidade — RN03). Armazena a chave privada do Cloudflare R2; o acesso é intermediado via Presigned URLs com expiração curta. |
| Atribuição | Entidade `ASSIGNMENT` registrando gestor, agente e data |
| Localização | Entidade `LOCATION` separada (GPS ou manual — RF05) |
| Notificações | Entidade `NOTIFICATION` com status de leitura |
| Idioma | Inglês (EN), snake_case |
| Escopo | Must Have (M) + Should Have (S) apenas |

---

## Entidades e Responsabilidades

| Entidade | RF cobertos | Ator principal |
|---|---|---|
| `ROLE` | RF01, RN11 | Sistema |
| `OCCURRENCE_STATUS` | RF02, RF08 | Sistema |
| `USER` | RF01, RN11 | Todos |
| `OCCURRENCE` | RF02, RF05, RF06, RF08, RF16 | Cidadão |
| `LOCATION` | RF05, RF06, RF14 | Cidadão |
| `PROPERTY` | RF17 (futuro) | Sistema |
| `MEDIA` | RF03, RF04, RF11, RN03 | Cidadão / Agente |
| `TRIAGE` | RF07, RN04, RN13 | Gestor |
| `ASSIGNMENT` | RF15, RN10 | Gestor |
| `INSPECTION` | RF12, RF13, RN07, RN08 | Agente |
| `STATUS_HISTORY` | RF08, RN06 | Sistema |
| `OCCURRENCE_EVENT` | RF08, RN06 | Sistema |
| `OCCURRENCE_HISTORY` | RF08, RN06 | Todos |
| `NOTIFICATION` | RF09 | Sistema |
