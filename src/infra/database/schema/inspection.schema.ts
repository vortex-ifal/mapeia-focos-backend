import { sql } from 'drizzle-orm';
import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { occurrencesTable } from './occurrence.schema';
import { usersTable } from './user.schema';

export const inspectionStatusEnum = pgEnum('inspection_status', [
  'draft',
  'completed',
]);

export const inspectionResultEnum = pgEnum('inspection_result', [
  'focus_eliminated',
  'larvicide_applied',
  'property_closed',
  'resident_refused',
  'abandoned_property',
  'return_required',
]);

export const inspectionsTable = pgTable(
  'inspections',
  {
    id: uuid('id')
      .default(sql`uuidv7()`)
      .primaryKey(),
    occurrenceId: uuid('occurrence_id')
      .references(() => occurrencesTable.id, { onDelete: 'cascade' })
      .notNull(),
    agentId: uuid('agent_id')
      .references(() => usersTable.id, { onDelete: 'restrict' })
      .notNull(),
    status: inspectionStatusEnum('status').default('draft').notNull(),
    condition: varchar('condition', { length: 100 }),
    actionsTaken: text('actions_taken'),
    notes: text('notes'),
    result: inspectionResultEnum('result'),
    clientRequestId: uuid('client_request_id'),
    inspectedAt: timestamp('inspected_at').defaultNow().notNull(),
    receivedAt: timestamp('received_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('inspections_occurrence_agent_client_request_uidx').on(
      table.occurrenceId,
      table.agentId,
      table.clientRequestId,
    ),
  ],
);

export type InspectionSelect = typeof inspectionsTable.$inferSelect;
export type InspectionInsert = typeof inspectionsTable.$inferInsert;
