import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { rolesTable } from './role.schema';
import { territoriesTable } from './territory.schema';

export const usersTable = pgTable(
  'users',
  {
    id: uuid('id').default(sql`uuidv7()`).primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    cpf: varchar('cpf', { length: 64 }).notNull(),
    email: varchar('email', { length: 255 }).unique().notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    roleId: uuid('role_id')
      .references(() => rolesTable.id, { onDelete: 'restrict' })
      .notNull(),
    territoryId: uuid('territory_id').references(() => territoriesTable.id, {
      onDelete: 'restrict',
    }),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [unique('users_cpf_role_id_unique').on(table.cpf, table.roleId)],
);

export type UserSelect = typeof usersTable.$inferSelect;
export type UserInsert = typeof usersTable.$inferInsert;