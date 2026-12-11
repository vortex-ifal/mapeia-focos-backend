# Diagrama de Classes — Mapeia Focos

> Diagrama de classes do modelo de domínio baseado nas entidades e enumerações implementadas em `src/entities/`.

## Diagrama de Classes (Domínio)

```mermaid
classDiagram
    direction TB

    %% ── Entidades de Identidade e Território ─────────────────
    class RoleEntity {
        -string? id
        -string name
    }

    class TerritoryEntity {
        -string? id
        -string? name
    }

    class UserEntity {
        -string? id
        -string name
        -string email
        -string password
        -string cpf
        -RoleEntity? role
        -TerritoryEntity? territory
        -boolean isActive
        -Date? createdAt
        -Date? updatedAt
    }

    %% ── Entidades de Ocorrência e Mídia ──────────────────────
    class OccurrenceStatusEntity {
        -string? id
        -string name
        -string key
    }

    class OccurrenceEntity {
        -string? id
        -string? protocol
        -string address
        -string description
        -string? situationType
        -number? latitude
        -number? longitude
        -OccurrenceStatusEntity? status
        -OccurrencePriority? priority
        -Date? archivedAt
        -string userId
        -MediaEntity[] media
        -Date? createdAt
        -Date? updatedAt
    }

    class MediaEntity {
        -string? id
        -string occurrenceId
        -string storageKey
        -string mimeType
        -number fileSizeBytes
        -MediaType type
        -boolean isPublic
        -Date? uploadedAt
        -string? url
    }

    %% ── Entidades de Operação em Campo e Auditoria ───────────
    class AssignmentEntity {
        -string? id
        -string occurrenceId
        -string agentId
        -string assignedByManagerId
        -string? notes
        -Date? assignedAt
    }

    class InspectionEntity {
        -string? id
        -string occurrenceId
        -string agentId
        -InspectionStatus status
        -string? condition
        -string? actionsTaken
        -string? notes
        -InspectionResult? result
        -string? clientRequestId
        -Date? inspectedAt
        -Date? receivedAt
        +shouldResolveOccurrence() boolean
        +requiresRescheduling() boolean
        +matchesCompletionPayload(other InspectionEntity) boolean
    }

    class OccurrenceEventEntity {
        -string? id
        -OccurrenceEventKey key
        -string description
    }

    class OccurrenceHistoryEntity {
        -string? id
        -string occurrenceId
        -string eventId
        -string? userId
        -Date? createdAt
    }

    %% ── Enumerações de Domínio ───────────────────────────────
    class OccurrencePriority {
        <<enumeration>>
        LOW
        MEDIUM
        HIGH
    }

    class OccurrenceStatusKey {
        <<enumeration>>
        REGISTERED
        UNDER_REVIEW
        REJECTED
        ACCEPTED
        FORWARDED_FOR_INSPECTION
        RESOLVED
        PENDING_RESCHEDULING
    }

    class MediaType {
        <<enumeration>>
        photo
        video
    }

    class InspectionStatus {
        <<enumeration>>
        DRAFT
        COMPLETED
    }

    class InspectionResult {
        <<enumeration>>
        FOCUS_ELIMINATED
        LARVICIDE_APPLIED
        PROPERTY_CLOSED
        RESIDENT_REFUSED
        ABANDONED_PROPERTY
        RETURN_REQUIRED
    }

    class OccurrenceEventKey {
        <<enumeration>>
        OCCURRENCE_CREATED
        STATUS_UPDATED
        PRIORITY_UPDATED
        AGENT_ASSIGNED
        OCCURRENCE_ARCHIVED
        OCCURRENCE_RESTORED
        INSPECTION_PERFORMED
        INSPECTION_PROPERTY_CLOSED
        INSPECTION_RESIDENT_REFUSED
        INSPECTION_ABANDONED_PROPERTY
        INSPECTION_RETURN_REQUIRED
    }

    %% ── Relacionamentos entre Entidades ──────────────────────
    UserEntity "0..*" --> "1" RoleEntity : possui
    UserEntity "0..*" --> "0..1" TerritoryEntity : atua em

    OccurrenceEntity "0..*" --> "1" UserEntity : reportada por
    OccurrenceEntity "0..*" --> "1" OccurrenceStatusEntity : possui status
    OccurrenceEntity "1" *-- "0..*" MediaEntity : contém

    AssignmentEntity "0..*" --> "1" OccurrenceEntity : vincula
    AssignmentEntity "0..*" --> "1" UserEntity : agente responsável
    AssignmentEntity "0..*" --> "1" UserEntity : gestor despachante

    InspectionEntity "0..*" --> "1" OccurrenceEntity : vistoria
    InspectionEntity "0..*" --> "1" UserEntity : executada por

    OccurrenceHistoryEntity "0..*" --> "1" OccurrenceEntity : compõe linha do tempo
    OccurrenceHistoryEntity "0..*" --> "1" OccurrenceEventEntity : referencia evento
    OccurrenceHistoryEntity "0..*" --> "0..1" UserEntity : registrada por

    %% ── Dependências com Enumerações ─────────────────────────
    OccurrenceEntity ..> OccurrencePriority
    OccurrenceStatusEntity ..> OccurrenceStatusKey
    MediaEntity ..> MediaType
    InspectionEntity ..> InspectionStatus
    InspectionEntity ..> InspectionResult
    OccurrenceEventEntity ..> OccurrenceEventKey
```

---

## Resumo das Entidades e Padrões

| Classe | Arquivo | Responsabilidade |
| :--- | :--- | :--- |
| `RoleEntity` | `src/entities/role/role.entity.ts` | Perfil de acesso (`citizen`, `agent`, `manager`) |
| `TerritoryEntity` | `src/entities/territory/territory.entity.ts` | Território/bairro de atuação vinculado a agentes |
| `UserEntity` | `src/entities/user/user.entity.ts` | Usuário do sistema (cidadão, agente ou gestor) |
| `OccurrenceStatusEntity` | `src/entities/occurrence-status/occurrence-status.entity.ts` | Status do ciclo de vida da ocorrência |
| `OccurrenceEntity` | `src/entities/occurrence/occurrence.entity.ts` | Agregado principal de denúncia/foco de vetor |
| `MediaEntity` | `src/entities/media/media.entity.ts` | Foto ou vídeo privado (`isPublic = false`) anexado à ocorrência |
| `AssignmentEntity` | `src/entities/assignment/assignment.entity.ts` | Atribuição/despacho de ocorrência para um agente |
| `InspectionEntity` | `src/entities/inspection/inspection.entity.ts` | Vistoria em campo (rascunho ou concluída) com regras de resolução e reagendamento |
| `OccurrenceEventEntity` | `src/entities/occurrence-event/occurrence-event.entity.ts` | Catálogo de tipos de evento da linha do tempo |
| `OccurrenceHistoryEntity` | `src/entities/occurrence-history/occurrence-history.entity.ts` | Registro cronológico de eventos de uma ocorrência |

### Padrões Complementares em `src/entities/`

- **Builders (`*.builder.ts`):** Todas as 10 entidades possuem um Builder dedicado para instanciação com validação de invariantes.
- **Máquina de Estados (`src/entities/occurrence/occurrence-state-machine.ts`):** Define as transições válidas entre estados de `OccurrenceStatusKey` e os estados elegíveis para priorização/despacho.
- **Read Models (`read-models/`) e Filtros (`filters/`):** Projeções somente leitura e critérios de consulta desacoplados dos DTOs HTTP (CQRS pragmático).
