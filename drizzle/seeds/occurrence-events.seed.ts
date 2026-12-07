import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../../src/infra/database/schema';
import { occurrenceEventsTable } from '../../src/infra/database/schema';
import { OccurrenceEventKey } from '../../src/entities';

export const SEED_OCCURRENCE_EVENTS = {
  OCCURRENCE_CREATED: {
    id: '01a1478e-1c4a-7999-8001-d10ebf63fc01',
    key: OccurrenceEventKey.OCCURRENCE_CREATED,
    description: 'Ocorrência registrada no sistema',
  },
  STATUS_UPDATED: {
    id: '01a1478e-1c4a-7999-8002-d10ebf63fc02',
    key: OccurrenceEventKey.STATUS_UPDATED,
    description: 'Status da ocorrência alterado',
  },
  PRIORITY_UPDATED: {
    id: '01a1478e-1c4a-7999-8003-d10ebf63fc03',
    key: OccurrenceEventKey.PRIORITY_UPDATED,
    description: 'Prioridade da ocorrência atualizada',
  },
  AGENT_ASSIGNED: {
    id: '01a1478e-1c4a-7999-8004-d10ebf63fc04',
    key: OccurrenceEventKey.AGENT_ASSIGNED,
    description: 'Agente responsável atribuído à ocorrência',
  },
  OCCURRENCE_ARCHIVED: {
    id: '01a1478e-1c4a-7999-8005-d10ebf63fc05',
    key: OccurrenceEventKey.OCCURRENCE_ARCHIVED,
    description: 'Ocorrência arquivada pela gestão',
  },
  OCCURRENCE_RESTORED: {
    id: '01a1478e-1c4a-7999-8006-d10ebf63fc06',
    key: OccurrenceEventKey.OCCURRENCE_RESTORED,
    description: 'Ocorrência restaurada pela gestão',
  },
  INSPECTION_PERFORMED: {
    id: '01a1478e-1c4a-7999-8007-d10ebf63fc07',
    key: OccurrenceEventKey.INSPECTION_PERFORMED,
    description: 'Vistoria realizada pelo agente',
  },
  INSPECTION_PROPERTY_CLOSED: {
    id: '01a1478e-1c4a-7999-8008-d10ebf63fc08',
    key: OccurrenceEventKey.INSPECTION_PROPERTY_CLOSED,
    description:
      'Vistoria pendente: imóvel fechado (aguardando reprogramação)',
  },
  INSPECTION_RESIDENT_REFUSED: {
    id: '01a1478e-1c4a-7999-8009-d10ebf63fc09',
    key: OccurrenceEventKey.INSPECTION_RESIDENT_REFUSED,
    description:
      'Vistoria pendente: acesso recusado pelo morador (aguardando reprogramação)',
  },
  INSPECTION_ABANDONED_PROPERTY: {
    id: '01a1478e-1c4a-7999-8010-d10ebf63fc10',
    key: OccurrenceEventKey.INSPECTION_ABANDONED_PROPERTY,
    description:
      'Vistoria pendente: imóvel abandonado (aguardando reprogramação)',
  },
  INSPECTION_RETURN_REQUIRED: {
    id: '01a1478e-1c4a-7999-8011-d10ebf63fc11',
    key: OccurrenceEventKey.INSPECTION_RETURN_REQUIRED,
    description:
      'Vistoria pendente: retorno necessário (aguardando reprogramação)',
  },
} as const;

export async function seedOccurrenceEvents(
  db: PostgresJsDatabase<typeof schema>,
): Promise<void> {
  const events = Object.values(SEED_OCCURRENCE_EVENTS);

  await db
    .insert(occurrenceEventsTable)
    .values(events)
    .onConflictDoNothing({ target: occurrenceEventsTable.key });
}
