import { sql } from 'drizzle-orm';
import { pgTable, uuid, varchar } from 'drizzle-orm/pg-core';

export const territoriesTable = pgTable('territories', {
  id: uuid('id').default(sql`uuidv7()`).primaryKey(),
  name: varchar('name', { length: 120 }).unique().notNull(),
});

export type TerritorySelect = typeof territoriesTable.$inferSelect;
export type TerritoryInsert = typeof territoriesTable.$inferInsert;
