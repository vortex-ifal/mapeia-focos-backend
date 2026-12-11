import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import {
  OccurrencePriority,
  OccurrenceStatusKey,
  type AgentWorkloadReadModel,
  type ListTeamMembersFilters,
  type TeamMemberDetailReadModel,
  type TeamMemberReadModel,
  UserEntity,
} from '../entities';
import {
  assignmentsTable,
  DRIZZLE_PROVIDER,
  type DrizzleDB,
  occurrencesTable,
  occurrenceStatusesTable,
  rolesTable,
  territoriesTable,
  usersTable,
} from '../infra';
import { RoleMapper, TerritoryMapper, UserMapper } from '../mappers';

@Injectable()
export class UsersRepository {
  constructor(
    @Inject(DRIZZLE_PROVIDER)
    private readonly db: DrizzleDB,
    private readonly mapper: UserMapper,
    private readonly roleMapper: RoleMapper,
    private readonly territoryMapper: TerritoryMapper,
  ) {}

  async create(entity: UserEntity): Promise<string> {
    const data = this.mapper.toPersistence(entity);

    const [inserted] = await this.db
      .insert(usersTable)
      .values(data)
      .returning({ id: usersTable.id });

    return inserted.id;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const [result] = await this.db
      .select({
        user: usersTable,
        role: rolesTable,
      })
      .from(usersTable)
      .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
      .where(eq(usersTable.email, email))
      .limit(1);

    if (!result) {
      return null;
    }

    const role = this.roleMapper.toDomainFromPersistence(result.role);
    return this.mapper.toDomainFromPersistence(result.user, role);
  }

  async findByCpfAndRoleNames(
    cpf: string,
    roleNames: string[],
  ): Promise<UserEntity | null> {
    if (roleNames.length === 0) {
      return null;
    }

    const [result] = await this.db
      .select({
        user: usersTable,
        role: rolesTable,
      })
      .from(usersTable)
      .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
      .where(
        and(eq(usersTable.cpf, cpf), inArray(rolesTable.name, roleNames)),
      )
      .limit(1);

    if (!result) {
      return null;
    }

    const role = this.roleMapper.toDomainFromPersistence(result.role);
    return this.mapper.toDomainFromPersistence(result.user, role);
  }

  async findById(id: string): Promise<UserEntity | null> {
    const [result] = await this.db
      .select({
        user: usersTable,
        role: rolesTable,
        territory: territoriesTable,
      })
      .from(usersTable)
      .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
      .leftJoin(
        territoriesTable,
        eq(usersTable.territoryId, territoriesTable.id),
      )
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!result) {
      return null;
    }

    const role = this.roleMapper.toDomainFromPersistence(result.role);
    const territory = result.territory
      ? this.territoryMapper.toDomainFromPersistence(result.territory)
      : null;

    return this.mapper.toDomainFromPersistence(result.user, role, territory);
  }

  async updateName(id: string, name: string): Promise<boolean> {
    const [updated] = await this.db
      .update(usersTable)
      .set({ name, updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id });

    return Boolean(updated);
  }

  async updatePassword(id: string, passwordHash: string): Promise<boolean> {
    const [updated] = await this.db
      .update(usersTable)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id });

    return Boolean(updated);
  }

  async update(entity: UserEntity): Promise<boolean> {
    if (!entity.id) {
      throw new Error('UserEntity id is required for update');
    }

    const data = this.mapper.toPersistence(entity);

    const [updated] = await this.db
      .update(usersTable)
      .set({
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        roleId: data.roleId,
        territoryId: data.territoryId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, entity.id))
      .returning({ id: usersTable.id });

    return Boolean(updated);
  }

  async deactivate(id: string): Promise<boolean> {
    const [updated] = await this.db
      .update(usersTable)
      .set({
        isActive: false,
        updatedAt: new Date(),
      })
      .where(and(eq(usersTable.id, id), eq(usersTable.isActive, true)))
      .returning({ id: usersTable.id });

    return Boolean(updated);
  }

  async findAgentsWithActiveTasks(): Promise<AgentWorkloadReadModel[]> {
    const latestAssignments = this.buildLatestAssignmentsSubquery();
    const activeTasksCount = count(occurrenceStatusesTable.id).mapWith(Number);

    const rows = await this.db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        territoryId: territoriesTable.id,
        territoryName: territoriesTable.name,
        activeTasksCount,
      })
      .from(usersTable)
      .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
      .leftJoin(
        territoriesTable,
        eq(usersTable.territoryId, territoriesTable.id),
      )
      .leftJoin(latestAssignments, eq(usersTable.id, latestAssignments.agentId))
      .leftJoin(
        occurrencesTable,
        and(
          eq(latestAssignments.occurrenceId, occurrencesTable.id),
          eq(occurrencesTable.isActive, true),
        ),
      )
      .leftJoin(
        occurrenceStatusesTable,
        and(
          eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
          eq(
            occurrenceStatusesTable.key,
            OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
          ),
        ),
      )
      .where(and(eq(rolesTable.name, 'agent'), eq(usersTable.isActive, true)))
      .groupBy(
        usersTable.id,
        usersTable.name,
        territoriesTable.id,
        territoriesTable.name,
      )
      .orderBy(asc(activeTasksCount), asc(usersTable.name));

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      territory:
        row.territoryId && row.territoryName
          ? { id: row.territoryId, name: row.territoryName }
          : null,
      activeTasksCount: row.activeTasksCount,
    }));
  }

  async findTeamMembers(
    page: number,
    pageSize: number,
    filters?: ListTeamMembersFilters,
  ): Promise<{ items: TeamMemberReadModel[]; total: number }> {
    const trimmedSearch = filters?.search?.trim();
    const escapedSearch = trimmedSearch
      ? trimmedSearch.replace(/[%_\\]/g, '\\$&')
      : undefined;
    const searchPattern = escapedSearch ? `%${escapedSearch}%` : undefined;

    const whereClause = and(
      inArray(rolesTable.name, ['agent', 'manager']),
      searchPattern
        ? or(
            ilike(usersTable.name, searchPattern),
            ilike(usersTable.email, searchPattern),
          )
        : undefined,
    );

    const latestAssignments = this.buildLatestAssignmentsSubquery();
    const activeTasksCount = count(occurrenceStatusesTable.id).mapWith(Number);
    const offset = (page - 1) * pageSize;

    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: usersTable.id,
          name: usersTable.name,
          email: usersTable.email,
          role: rolesTable.name,
          territoryId: territoriesTable.id,
          territoryName: territoriesTable.name,
          isActive: usersTable.isActive,
          activeTasksCount,
        })
        .from(usersTable)
        .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
        .leftJoin(
          territoriesTable,
          eq(usersTable.territoryId, territoriesTable.id),
        )
        .leftJoin(latestAssignments, eq(usersTable.id, latestAssignments.agentId))
        .leftJoin(
          occurrencesTable,
          and(
            eq(latestAssignments.occurrenceId, occurrencesTable.id),
            eq(occurrencesTable.isActive, true),
          ),
        )
        .leftJoin(
          occurrenceStatusesTable,
          and(
            eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
            eq(
              occurrenceStatusesTable.key,
              OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
            ),
          ),
        )
        .where(whereClause)
        .groupBy(
          usersTable.id,
          usersTable.name,
          usersTable.email,
          rolesTable.name,
          territoriesTable.id,
          territoriesTable.name,
          usersTable.isActive,
        )
        .orderBy(asc(usersTable.name), asc(usersTable.id))
        .limit(pageSize)
        .offset(offset),
      this.db
        .select({ total: count(usersTable.id).mapWith(Number) })
        .from(usersTable)
        .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
        .where(whereClause),
    ]);

    const items: TeamMemberReadModel[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      territory:
        row.territoryId && row.territoryName
          ? { id: row.territoryId, name: row.territoryName }
          : null,
      isActive: row.isActive,
      activeTasksCount: row.activeTasksCount,
    }));

    return {
      items,
      total: totalRows[0]?.total ?? 0,
    };
  }

  async findTeamMemberById(
    id: string,
  ): Promise<TeamMemberDetailReadModel | null> {
    const [member] = await this.db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: rolesTable.name,
        territoryId: territoriesTable.id,
        territoryName: territoriesTable.name,
        isActive: usersTable.isActive,
        createdAt: usersTable.createdAt,
        updatedAt: usersTable.updatedAt,
      })
      .from(usersTable)
      .innerJoin(rolesTable, eq(usersTable.roleId, rolesTable.id))
      .leftJoin(
        territoriesTable,
        eq(usersTable.territoryId, territoriesTable.id),
      )
      .where(
        and(
          eq(usersTable.id, id),
          inArray(rolesTable.name, ['agent', 'manager']),
        ),
      )
      .limit(1);

    if (!member) {
      return null;
    }

    const latestAssignments = this.buildLatestAssignmentsSubquery();

    const assignments = await this.db
      .select({
        occurrenceId: occurrencesTable.id,
        protocol: occurrencesTable.protocol,
        address: occurrencesTable.address,
        priority: occurrencesTable.priority,
        statusKey: occurrenceStatusesTable.key,
        statusName: occurrenceStatusesTable.name,
        assignedAt: latestAssignments.assignedAt,
        notes: latestAssignments.notes,
      })
      .from(latestAssignments)
      .innerJoin(
        occurrencesTable,
        and(
          eq(latestAssignments.occurrenceId, occurrencesTable.id),
          eq(occurrencesTable.isActive, true),
        ),
      )
      .innerJoin(
        occurrenceStatusesTable,
        and(
          eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
          eq(
            occurrenceStatusesTable.key,
            OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
          ),
        ),
      )
      .where(eq(latestAssignments.agentId, id))
      .orderBy(desc(latestAssignments.assignedAt), desc(occurrencesTable.id));

    return {
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      territory:
        member.territoryId && member.territoryName
          ? { id: member.territoryId, name: member.territoryName }
          : null,
      isActive: member.isActive,
      createdAt: member.createdAt,
      updatedAt: member.updatedAt,
      assignments: assignments.map((assignment) => ({
        ...assignment,
        priority: (assignment.priority as OccurrencePriority | null) ?? null,
      })),
    };
  }

  private buildLatestAssignmentsSubquery() {
    return this.db
      .selectDistinctOn([assignmentsTable.occurrenceId], {
        occurrenceId: assignmentsTable.occurrenceId,
        agentId: assignmentsTable.agentId,
        assignedAt: assignmentsTable.assignedAt,
        notes: assignmentsTable.notes,
      })
      .from(assignmentsTable)
      .orderBy(
        assignmentsTable.occurrenceId,
        desc(assignmentsTable.assignedAt),
        desc(assignmentsTable.id),
      )
      .as('latest_assignments');
  }
}
