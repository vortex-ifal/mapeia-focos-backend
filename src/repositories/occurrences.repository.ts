import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  between,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  AgentWorklistOrderBy,
  OccurrenceEntity,
  OccurrencePriority,
  OccurrenceStatusKey,
  PRIORITIZABLE_OCCURRENCE_STATUSES,
  OccurrenceHistoryEntity,
  type AgentDashboardReadModel,
  type AgentWorklistFilters,
  type HeatmapPointReadModel,
  type ListOccurrencesFilters,
  type NearbyOccurrenceReadModel,
  type OccurrenceCreatedReadModel,
  type OccurrenceDetailReadModel,
  type OccurrenceHistoryReadModel,
  type OccurrenceProtocolStatusReadModel,
} from '../entities';
import {
  assignmentsTable,
  DRIZZLE_PROVIDER,
  type DrizzleDB,
  mediaTable,
  occurrenceEventsTable,
  occurrenceHistoryTable,
  occurrencesTable,
  occurrenceStatusesTable,
  statusHistoriesTable,
  usersTable,
} from '../infra';
import { OccurrenceHistoryMapper, OccurrenceMapper } from '../mappers';

@Injectable()
export class OccurrencesRepository {
  constructor(
    @Inject(DRIZZLE_PROVIDER)
    private readonly db: DrizzleDB,
    private readonly mapper: OccurrenceMapper,
    private readonly historyMapper: OccurrenceHistoryMapper,
  ) {}

  async create(
    entity: OccurrenceEntity,
    historyEntity?: OccurrenceHistoryEntity,
  ): Promise<OccurrenceCreatedReadModel> {
    const data = this.mapper.toPersistence(entity);

    return this.db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(occurrencesTable)
        .values(data)
        .returning({
          id: occurrencesTable.id,
          protocol: occurrencesTable.protocol,
        });

      if (historyEntity) {
        await tx.insert(occurrenceHistoryTable).values({
          occurrenceId: inserted.id,
          eventId: historyEntity.eventId,
          userId: historyEntity.userId ,
        });
      }

      return {
        id: inserted.id,
        protocol: inserted.protocol,
      };
    });
  }

  async findById(id: string): Promise<OccurrenceEntity | null> {
    const [row] = await this.db
      .select({
        occurrence: occurrencesTable,
        status: occurrenceStatusesTable,
      })
      .from(occurrencesTable)
      .leftJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .where(
        and(eq(occurrencesTable.id, id), eq(occurrencesTable.isActive, true)),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    return this.mapper.toDomainFromPersistence({
      ...row.occurrence,
      status: row.status,
    });
  }

  async findDetailsById(id: string): Promise<OccurrenceDetailReadModel | null> {
    const latestAssignments = this.getLatestAssignmentsSubquery();

    const [row] = await this.db
      .select({
        occurrence: occurrencesTable,
        status: occurrenceStatusesTable,
        agentId: usersTable.id,
        agentName: usersTable.name,
      })
      .from(occurrencesTable)
      .leftJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .leftJoin(
        latestAssignments,
        eq(occurrencesTable.id, latestAssignments.occurrenceId),
      )
      .leftJoin(usersTable, eq(latestAssignments.agentId, usersTable.id))
      .where(
        and(eq(occurrencesTable.id, id), eq(occurrencesTable.isActive, true)),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    const [mediaRows, history] = await Promise.all([
      this.db
        .select()
        .from(mediaTable)
        .where(eq(mediaTable.occurrenceId, id))
        .orderBy(asc(mediaTable.uploadedAt)),
      this.findHistoryByOccurrenceId(id),
    ]);

    const occurrence = this.mapper.toDomainFromPersistence({
      ...row.occurrence,
      status: row.status,
      media: mediaRows,
    });

    return {
      occurrence,
      assignedAgent:
        row.agentId && row.agentName
          ? { id: row.agentId, name: row.agentName }
          : null,
      history,
    };
  }

  async findStatusByProtocol(
    protocol: string,
  ): Promise<OccurrenceProtocolStatusReadModel | null> {
    const [row] = await this.db
      .select({
        protocol: occurrencesTable.protocol,
        statusKey: occurrenceStatusesTable.key,
        statusName: occurrenceStatusesTable.name,
      })
      .from(occurrencesTable)
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .where(
        and(
          eq(occurrencesTable.protocol, protocol),
          eq(occurrencesTable.isActive, true),
        ),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      protocol: row.protocol,
      statusKey: row.statusKey,
      statusName: row.statusName,
    };
  }

  async updateStatusWithHistory(
    occurrenceId: string,
    previousStatusId: string,
    newStatusId: string,
    changedByUserId: string,
    historyEntity?: OccurrenceHistoryEntity,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const operationAt = new Date();
      const [updated] = await tx
        .update(occurrencesTable)
        .set({
          statusId: newStatusId,
          updatedAt: operationAt,
        })
        .where(
          and(
            eq(occurrencesTable.id, occurrenceId),
            eq(occurrencesTable.isActive, true),
            eq(occurrencesTable.statusId, previousStatusId),
          ),
        )
        .returning({ id: occurrencesTable.id });

      if (!updated) {
        return false;
      }

      await tx.insert(statusHistoriesTable).values({
        occurrenceId,
        previousStatusId,
        newStatusId,
        changedByUserId,
      });

      if (historyEntity) {
        await tx
          .insert(occurrenceHistoryTable)
          .values(this.historyMapper.toPersistence(historyEntity));
      }

      return true;
    });
  }

  async updatePriority(
    id: string,
    expectedStatusId: string,
    priority: OccurrencePriority,
    historyEntity?: OccurrenceHistoryEntity,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const operationAt = new Date();
      const [updated] = await tx
        .update(occurrencesTable)
        .set({
          priority,
          updatedAt: operationAt,
        })
        .where(
          and(
            eq(occurrencesTable.id, id),
            eq(occurrencesTable.isActive, true),
            eq(occurrencesTable.statusId, expectedStatusId),
            inArray(
              occurrencesTable.statusId,
              tx
                .select({ id: occurrenceStatusesTable.id })
                .from(occurrenceStatusesTable)
                .where(
                  inArray(
                    occurrenceStatusesTable.key,
                    PRIORITIZABLE_OCCURRENCE_STATUSES,
                  ),
                ),
            ),
          ),
        )
        .returning({ id: occurrencesTable.id });

      if (!updated) {
        return false;
      }

      if (historyEntity) {
        await tx
          .insert(occurrenceHistoryTable)
          .values(this.historyMapper.toPersistence(historyEntity));
      }

      return true;
    });
  }

  async findHistoryByOccurrenceId(
    occurrenceId: string,
  ): Promise<OccurrenceHistoryReadModel[]> {
    const rows = await this.db
      .select({
        id: occurrenceHistoryTable.id,
        eventKey: occurrenceEventsTable.key,
        eventDescription: occurrenceEventsTable.description,
        userId: usersTable.id,
        userName: usersTable.name,
        createdAt: occurrenceHistoryTable.createdAt,
      })
      .from(occurrenceHistoryTable)
      .innerJoin(
        occurrenceEventsTable,
        eq(occurrenceHistoryTable.eventId, occurrenceEventsTable.id),
      )
      .leftJoin(usersTable, eq(occurrenceHistoryTable.userId, usersTable.id))
      .where(eq(occurrenceHistoryTable.occurrenceId, occurrenceId))
      .orderBy(asc(occurrenceHistoryTable.createdAt));

    return rows.map((row) => ({
      id: row.id,
      eventKey: row.eventKey,
      eventDescription: row.eventDescription,
      author:
        row.userId && row.userName
          ? { id: row.userId, name: row.userName }
          : null,
      createdAt: row.createdAt,
    }));
  }

  async softDelete(id: string): Promise<boolean> {
    const operationAt = new Date();
    const [updated] = await this.db
      .update(occurrencesTable)
      .set({
        isActive: false,
        updatedAt: operationAt,
      })
      .where(
        and(eq(occurrencesTable.id, id), eq(occurrencesTable.isActive, true)),
      )
      .returning({ id: occurrencesTable.id });

    return !!updated;
  }

  async archiveWithHistory(
    id: string,
    expectedStatusId: string,
    historyEntity: OccurrenceHistoryEntity,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const operationAt = new Date();
      const [updated] = await tx
        .update(occurrencesTable)
        .set({ archivedAt: operationAt, updatedAt: operationAt })
        .where(
          and(
            eq(occurrencesTable.id, id),
            eq(occurrencesTable.isActive, true),
            eq(occurrencesTable.statusId, expectedStatusId),
            isNull(occurrencesTable.archivedAt),
          ),
        )
        .returning({ id: occurrencesTable.id });

      if (!updated) {
        return false;
      }

      await tx
        .insert(occurrenceHistoryTable)
        .values(this.historyMapper.toPersistence(historyEntity));

      return true;
    });
  }

  async restoreWithHistory(
    id: string,
    historyEntity: OccurrenceHistoryEntity,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const operationAt = new Date();
      const [updated] = await tx
        .update(occurrencesTable)
        .set({ archivedAt: null, updatedAt: operationAt })
        .where(
          and(
            eq(occurrencesTable.id, id),
            eq(occurrencesTable.isActive, true),
            isNotNull(occurrencesTable.archivedAt),
          ),
        )
        .returning({ id: occurrencesTable.id });

      if (!updated) {
        return false;
      }

      await tx
        .insert(occurrenceHistoryTable)
        .values(this.historyMapper.toPersistence(historyEntity));

      return true;
    });
  }

  async findAll(
    page: number,
    pageSize: number,
    filters?: ListOccurrencesFilters,
  ): Promise<{ items: OccurrenceEntity[]; total: number }> {
    const skip = (page - 1) * pageSize;
    const addressPattern = filters?.address
      ? `%${filters.address}%`
      : undefined;

    const latestAssignments = filters?.agentId
      ? this.getLatestAssignmentsSubquery()
      : null;

    const whereConditions = and(
      eq(occurrencesTable.isActive, true),
      filters?.statusKey
        ? eq(occurrenceStatusesTable.key, filters.statusKey)
        : undefined,
      filters?.priority
        ? eq(occurrencesTable.priority, filters.priority)
        : undefined,
      addressPattern
        ? ilike(occurrencesTable.address, addressPattern)
        : undefined,
      latestAssignments && filters?.agentId
        ? eq(latestAssignments.agentId, filters.agentId)
        : undefined,
      filters?.userId
        ? eq(occurrencesTable.userId, filters.userId)
        : undefined,
    );

    let rowsQuery = this.db
      .select({
        occurrence: occurrencesTable,
        status: occurrenceStatusesTable,
      })
      .from(occurrencesTable)
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .$dynamic();

    let countQuery = this.db
      .select({ total: count() })
      .from(occurrencesTable)
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .$dynamic();

    if (latestAssignments) {
      rowsQuery = rowsQuery.innerJoin(
        latestAssignments,
        eq(occurrencesTable.id, latestAssignments.occurrenceId),
      );
      countQuery = countQuery.innerJoin(
        latestAssignments,
        eq(occurrencesTable.id, latestAssignments.occurrenceId),
      );
    }

    const [rows, [countResult]] = await Promise.all([
      rowsQuery
        .where(whereConditions)
        .orderBy(desc(occurrencesTable.createdAt), asc(occurrencesTable.id))
        .limit(pageSize)
        .offset(skip),
      countQuery.where(whereConditions),
    ]);

    return {
      items: rows.map((row) =>
        this.mapper.toDomainFromPersistence({
          ...row.occurrence,
          status: row.status,
        }),
      ),
      total: countResult?.total ?? 0,
    };
  }

  async findNearby(
    latitude: number,
    longitude: number,
    radiusMeters: number,
    limit: number,
    excludeId?: string,
  ): Promise<NearbyOccurrenceReadModel[]> {
    const metersPerDegree = 111_320;
    const deltaLat = radiusMeters / metersPerDegree;
    const deltaLng =
      radiusMeters / (metersPerDegree * Math.cos((latitude * Math.PI) / 180));

    // Pré-calcula os limites da caixa delimitadora para evitar erros de parser do TS no between
    const minLat = latitude - deltaLat;
    const maxLat = latitude + deltaLat;
    const minLng = longitude - deltaLng;
    const maxLng = longitude + deltaLng;

    const lat = sql`${occurrencesTable.latitude}::float8`;
    const lng = sql`${occurrencesTable.longitude}::float8`;
    const originLat = sql`${latitude}::float8`;
    const originLng = sql`${longitude}::float8`;

    const distance = sql<number>`6371000 * acos(least(1.0, greatest(-1.0,
      cos(radians(${originLat})) * cos(radians(${lat})) * cos(radians(${lng}) - radians(${originLng}))
      + sin(radians(${originLat})) * sin(radians(${lat}))
    )))`;

    const rows = await this.db
      .select({
        id: occurrencesTable.id,
        latitude: occurrencesTable.latitude,
        longitude: occurrencesTable.longitude,
        createdAt: occurrencesTable.createdAt,
        statusKey: occurrenceStatusesTable.key,
        statusName: occurrenceStatusesTable.name,
        distanceMeters: distance.mapWith(Number),
      })
      .from(occurrencesTable)
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .where(
        and(
          eq(occurrencesTable.isActive, true),
          excludeId ? ne(occurrencesTable.id, excludeId) : undefined,
          ne(occurrenceStatusesTable.key, OccurrenceStatusKey.REJECTED),
          between(occurrencesTable.latitude, minLat, maxLat),
          between(occurrencesTable.longitude, minLng, maxLng),
          lte(distance, radiusMeters),
        ),
      )
      .orderBy(asc(distance))
      .limit(limit);

    return rows.map((row) => this.mapper.toNearbyReadModelFromPersistence(row));
  }

  async findAgentDashboard(agentId: string): Promise<AgentDashboardReadModel> {
    const latestAssignments = this.getLatestAssignmentsSubquery();

    const rows = await this.db
      .select({
        occurrence: occurrencesTable,
        status: occurrenceStatusesTable,
      })
      .from(latestAssignments)
      .innerJoin(
        occurrencesTable,
        eq(occurrencesTable.id, latestAssignments.occurrenceId),
      )
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .where(
        and(
          eq(latestAssignments.agentId, agentId),
          eq(occurrencesTable.isActive, true),
          eq(
            occurrenceStatusesTable.key,
            OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
          ),
        ),
      );

    const entities = rows.map((row) =>
      this.mapper.toDomainFromPersistence({
        ...row.occurrence,
        status: row.status,
      }),
    );

    const totalAssigned = entities.length;
    const totalHighPriority = entities.filter(
      (e) => e.priority === OccurrencePriority.HIGH,
    ).length;
    const totalInspections = entities.filter(
      (e) => e.status?.key === OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
    ).length;

    const priorityOrder: Record<string, number> = {
      [OccurrencePriority.HIGH]: 1,
      [OccurrencePriority.MEDIUM]: 2,
      [OccurrencePriority.LOW]: 3,
    };

    const sorted = [...entities].sort((a, b) => {
      const pa = a.priority ? (priorityOrder[a.priority] ?? 4) : 4;
      const pb = b.priority ? (priorityOrder[b.priority] ?? 4) : 4;
      if (pa !== pb) return pa - pb;
      return (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0);
    });

    return {
      totalAssigned,
      totalHighPriority,
      totalInspections,
      nextPriority: sorted[0] ?? null,
    };
  }

  async findAssignedToAgent(
    agentId: string,
    filters?: AgentWorklistFilters,
  ): Promise<OccurrenceEntity[]> {
    const latestAssignments = this.getLatestAssignmentsSubquery();
    const orderClauses = this.buildWorklistOrderClauses(filters);

    const rows = await this.db
      .select({
        occurrence: occurrencesTable,
        status: occurrenceStatusesTable,
      })
      .from(latestAssignments)
      .innerJoin(
        occurrencesTable,
        eq(occurrencesTable.id, latestAssignments.occurrenceId),
      )
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .where(
        and(
          eq(latestAssignments.agentId, agentId),
          eq(occurrencesTable.isActive, true),
          eq(
            occurrenceStatusesTable.key,
            OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
          ),
        ),
      )
      .orderBy(...orderClauses);

    return rows.map((row) =>
      this.mapper.toDomainFromPersistence({
        ...row.occurrence,
        status: row.status,
      }),
    );
  }

  async findHeatmapPoints(): Promise<HeatmapPointReadModel[]> {
    const rows = await this.db
      .select({
        latitude: occurrencesTable.latitude,
        longitude: occurrencesTable.longitude,
      })
      .from(occurrencesTable)
      .innerJoin(
        occurrenceStatusesTable,
        eq(occurrencesTable.statusId, occurrenceStatusesTable.id),
      )
      .where(
        and(
          eq(occurrencesTable.isActive, true),
          isNotNull(occurrencesTable.latitude),
          isNotNull(occurrencesTable.longitude),
          inArray(occurrenceStatusesTable.key, [
            OccurrenceStatusKey.ACCEPTED,
            OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
            OccurrenceStatusKey.PENDING_RESCHEDULING,
          ]),
        ),
      );

    return rows
      .filter((r) => r.latitude !== null && r.longitude !== null)
      .map((r) => ({
        latitude: r.latitude as number,
        longitude: r.longitude as number,
      }));
  }

  private getLatestAssignmentsSubquery() {
    return this.db
      .selectDistinctOn([assignmentsTable.occurrenceId], {
        occurrenceId: assignmentsTable.occurrenceId,
        agentId: assignmentsTable.agentId,
      })
      .from(assignmentsTable)
      .orderBy(
        assignmentsTable.occurrenceId,
        desc(assignmentsTable.assignedAt),
        desc(assignmentsTable.id),
      )
      .as('latest_assignments');
  }

  private buildWorklistOrderClauses(filters?: AgentWorklistFilters): SQL[] {
    const priorityOrder = sql<number>`case ${occurrencesTable.priority}
      when 'high' then 1
      when 'medium' then 2
      when 'low' then 3
      else 4
    end`;

    const trailingOrder = [
      priorityOrder,
      asc(occurrencesTable.createdAt),
      asc(occurrencesTable.id),
    ];

    if (filters?.orderBy === AgentWorklistOrderBy.STATUS) {
      return [asc(occurrenceStatusesTable.name), ...trailingOrder];
    }

    if (filters?.orderBy === AgentWorklistOrderBy.ADDRESS) {
      return [asc(occurrencesTable.address), ...trailingOrder];
    }

    return trailingOrder;
  }
}
