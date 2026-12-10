import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import {
  InspectionEntity,
  InspectionStatus,
  OccurrenceHistoryEntity,
} from '../entities';
import {
  DRIZZLE_PROVIDER,
  type DrizzleDB,
  inspectionsTable,
  occurrenceHistoryTable,
  occurrencesTable,
  statusHistoriesTable,
} from '../infra';
import { InspectionMapper, OccurrenceHistoryMapper } from '../mappers';

export interface OccurrenceStatusTransition {
  previousStatusId: string;
  newStatusId: string;
}

export interface CompleteInspectionPersistenceResult {
  inspection: InspectionEntity;
  created: boolean;
}

@Injectable()
export class InspectionsRepository {
  constructor(
    @Inject(DRIZZLE_PROVIDER)
    private readonly db: DrizzleDB,
    private readonly mapper: InspectionMapper,
    private readonly historyMapper: OccurrenceHistoryMapper,
  ) {}

  async findDraftByOccurrenceAndAgent(
    occurrenceId: string,
    agentId: string,
  ): Promise<InspectionEntity | null> {
    const [row] = await this.db
      .select()
      .from(inspectionsTable)
      .where(
        and(
          eq(inspectionsTable.occurrenceId, occurrenceId),
          eq(inspectionsTable.agentId, agentId),
          eq(inspectionsTable.status, InspectionStatus.DRAFT),
        ),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    return this.mapper.toDomainFromPersistence(row);
  }

  async findByClientRequestId(
    occurrenceId: string,
    agentId: string,
    clientRequestId: string,
  ): Promise<InspectionEntity | null> {
    const [row] = await this.db
      .select()
      .from(inspectionsTable)
      .where(
        and(
          eq(inspectionsTable.occurrenceId, occurrenceId),
          eq(inspectionsTable.agentId, agentId),
          eq(inspectionsTable.clientRequestId, clientRequestId),
        ),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    return this.mapper.toDomainFromPersistence(row);
  }

  async findByOccurrenceId(occurrenceId: string): Promise<InspectionEntity[]> {
    const rows = await this.db
      .select()
      .from(inspectionsTable)
      .where(eq(inspectionsTable.occurrenceId, occurrenceId))
      .orderBy(desc(inspectionsTable.inspectedAt), desc(inspectionsTable.id));

    return rows.map((row) => this.mapper.toDomainFromPersistence(row));
  }

  async upsertDraft(entity: InspectionEntity): Promise<InspectionEntity> {
    return this.db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(inspectionsTable)
        .where(
          and(
            eq(inspectionsTable.occurrenceId, entity.occurrenceId),
            eq(inspectionsTable.agentId, entity.agentId),
            eq(inspectionsTable.status, InspectionStatus.DRAFT),
          ),
        )
        .limit(1);

      if (existing) {
        const [updated] = await tx
          .update(inspectionsTable)
          .set({
            condition: entity.condition,
            actionsTaken: entity.actionsTaken,
            notes: entity.notes,
          })
          .where(eq(inspectionsTable.id, existing.id))
          .returning();

        return this.mapper.toDomainFromPersistence(updated);
      }

      const [inserted] = await tx
        .insert(inspectionsTable)
        .values(this.mapper.toPersistence(entity))
        .returning();

      return this.mapper.toDomainFromPersistence(inserted);
    });
  }

  async completeWithStatusUpdate(
    entity: InspectionEntity,
    expectedStatusId: string,
    statusTransition?: OccurrenceStatusTransition,
    historyEntity?: OccurrenceHistoryEntity,
  ): Promise<CompleteInspectionPersistenceResult | null> {
    return this.db.transaction(async (tx) => {
      const [lockedOccurrence] = await tx
        .select({
          id: occurrencesTable.id,
          statusId: occurrencesTable.statusId,
          isActive: occurrencesTable.isActive,
          archivedAt: occurrencesTable.archivedAt,
        })
        .from(occurrencesTable)
        .where(eq(occurrencesTable.id, entity.occurrenceId))
        .for('update');

      if (entity.clientRequestId) {
        const [existingByRequestId] = await tx
          .select()
          .from(inspectionsTable)
          .where(
            and(
              eq(inspectionsTable.occurrenceId, entity.occurrenceId),
              eq(inspectionsTable.agentId, entity.agentId),
              eq(inspectionsTable.clientRequestId, entity.clientRequestId),
            ),
          )
          .limit(1);

        if (existingByRequestId) {
          return {
            inspection: this.mapper.toDomainFromPersistence(existingByRequestId),
            created: false,
          };
        }
      }

      if (
        !lockedOccurrence ||
        !lockedOccurrence.isActive ||
        lockedOccurrence.archivedAt !== null ||
        lockedOccurrence.statusId !== expectedStatusId
      ) {
        return null;
      }

      if (statusTransition) {
        await tx
          .update(occurrencesTable)
          .set({
            statusId: statusTransition.newStatusId,
            updatedAt: new Date(),
          })
          .where(eq(occurrencesTable.id, entity.occurrenceId));

        await tx.insert(statusHistoriesTable).values({
          occurrenceId: entity.occurrenceId,
          previousStatusId: statusTransition.previousStatusId,
          newStatusId: statusTransition.newStatusId,
          changedByUserId: entity.agentId,
        });
      }

      if (historyEntity) {
        await tx
          .insert(occurrenceHistoryTable)
          .values(this.historyMapper.toPersistence(historyEntity));
      }

      const [existingDraft] = await tx
        .select({ id: inspectionsTable.id })
        .from(inspectionsTable)
        .where(
          and(
            eq(inspectionsTable.occurrenceId, entity.occurrenceId),
            eq(inspectionsTable.agentId, entity.agentId),
            eq(inspectionsTable.status, InspectionStatus.DRAFT),
          ),
        )
        .limit(1);

      const receivedAt = new Date();
      const inspectedAt = entity.inspectedAt ?? receivedAt;

      if (existingDraft) {
        const [updatedInspection] = await tx
          .update(inspectionsTable)
          .set({
            status: InspectionStatus.COMPLETED,
            condition: entity.condition,
            actionsTaken: entity.actionsTaken,
            notes: entity.notes,
            result: entity.result,
            clientRequestId: entity.clientRequestId,
            inspectedAt,
            receivedAt,
          })
          .where(
            and(
              eq(inspectionsTable.id, existingDraft.id),
              eq(inspectionsTable.status, InspectionStatus.DRAFT),
            ),
          )
          .returning();

        if (!updatedInspection) {
          return null;
        }

        return {
          inspection: this.mapper.toDomainFromPersistence(updatedInspection),
          created: true,
        };
      }

      const [insertedInspection] = await tx
        .insert(inspectionsTable)
        .values({
          ...this.mapper.toPersistence(entity),
          inspectedAt,
          receivedAt,
        })
        .returning();

      return {
        inspection: this.mapper.toDomainFromPersistence(insertedInspection),
        created: true,
      };
    });
  }
}
