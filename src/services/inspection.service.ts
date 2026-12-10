import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  InspectionEntity,
  InspectionResult,
  OccurrenceEntity,
  OccurrenceEventKey,
  OccurrenceHistoryBuilder,
  OccurrenceHistoryEntity,
  OccurrenceStatusKey,
} from '../entities';
import {
  AssignmentsRepository,
  InspectionsRepository,
  OccurrenceEventsRepository,
  OccurrencesRepository,
  OccurrenceStatusesRepository,
  type CompleteInspectionPersistenceResult,
  type OccurrenceStatusTransition,
} from '../repositories';

@Injectable()
export class InspectionService {
  constructor(
    private readonly inspectionsRepository: InspectionsRepository,
    private readonly occurrencesRepository: OccurrencesRepository,
    private readonly assignmentsRepository: AssignmentsRepository,
    private readonly occurrenceStatusesRepository: OccurrenceStatusesRepository,
    private readonly occurrenceEventsRepository: OccurrenceEventsRepository,
  ) {}

  async saveDraft(
    occurrenceId: string,
    agentId: string,
    draftInput: InspectionEntity,
  ): Promise<InspectionEntity> {
    await this.validateOccurrenceAndAgentAccess(occurrenceId, agentId);
    return this.inspectionsRepository.upsertDraft(draftInput);
  }

  async getDraft(
    occurrenceId: string,
    agentId: string,
  ): Promise<InspectionEntity> {
    await this.validateOccurrenceAndAgentAccess(occurrenceId, agentId);

    const draft =
      await this.inspectionsRepository.findDraftByOccurrenceAndAgent(
        occurrenceId,
        agentId,
      );
    if (!draft) {
      throw new NotFoundException(
        'Nenhum rascunho de vistoria encontrado para esta ocorrência',
      );
    }

    return draft;
  }

  async complete(
    occurrenceId: string,
    agentId: string,
    input: InspectionEntity,
  ): Promise<InspectionEntity> {
    const occurrence = await this.occurrencesRepository.findById(occurrenceId);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    if (input.clientRequestId) {
      const existingInspection =
        await this.inspectionsRepository.findByClientRequestId(
          occurrenceId,
          agentId,
          input.clientRequestId,
        );

      if (existingInspection) {
        return this.resolveIdempotentInspection(existingInspection, input);
      }
    }

    await this.validateLoadedOccurrenceAndAgentAccess(
      occurrenceId,
      occurrence,
      agentId,
    );

    const currentStatusId = occurrence.status?.id;
    if (!currentStatusId) {
      throw new InternalServerErrorException(
        'Status atual da ocorrência não identificado no sistema',
      );
    }

    let statusTransition: OccurrenceStatusTransition | undefined;
    let historyEntity: OccurrenceHistoryEntity | undefined;

    if (input.shouldResolveOccurrence()) {
      const resolvedStatus = await this.occurrenceStatusesRepository.findByKey(
        OccurrenceStatusKey.RESOLVED,
      );
      if (!resolvedStatus?.id) {
        throw new InternalServerErrorException(
          'Status "resolved" não encontrado no sistema',
        );
      }

      const inspectionEvent = await this.occurrenceEventsRepository.findByKey(
        OccurrenceEventKey.INSPECTION_PERFORMED,
      );
      if (!inspectionEvent?.id) {
        throw new InternalServerErrorException(
          'Evento "inspection_performed" não encontrado no sistema',
        );
      }

      statusTransition = {
        previousStatusId: currentStatusId,
        newStatusId: resolvedStatus.id,
      };
      historyEntity = OccurrenceHistoryBuilder.create()
        .withOccurrenceId(occurrenceId)
        .withEventId(inspectionEvent.id)
        .withUserId(agentId)
        .build();
    } else if (input.requiresRescheduling()) {
      const pendingReschedulingStatus =
        await this.occurrenceStatusesRepository.findByKey(
          OccurrenceStatusKey.PENDING_RESCHEDULING,
        );
      if (!pendingReschedulingStatus?.id) {
        throw new InternalServerErrorException(
          'Status "pending_rescheduling" não encontrado no sistema',
        );
      }

      const eventKey = this.resolvePendingReschedulingEventKey(input.result);
      const pendingEvent =
        await this.occurrenceEventsRepository.findByKey(eventKey);
      if (!pendingEvent?.id) {
        throw new InternalServerErrorException(
          `Evento "${eventKey}" não encontrado no sistema`,
        );
      }

      statusTransition = {
        previousStatusId: currentStatusId,
        newStatusId: pendingReschedulingStatus.id,
      };
      historyEntity = OccurrenceHistoryBuilder.create()
        .withOccurrenceId(occurrenceId)
        .withEventId(pendingEvent.id)
        .withUserId(agentId)
        .build();
    }

    let persistenceResult: CompleteInspectionPersistenceResult | null;
    try {
      persistenceResult =
        await this.inspectionsRepository.completeWithStatusUpdate(
          input,
          currentStatusId,
          statusTransition,
          historyEntity,
        );
    } catch (error) {
      if (this.isUniqueViolationError(error) && input.clientRequestId) {
        const existingAfterConflict =
          await this.inspectionsRepository.findByClientRequestId(
            occurrenceId,
            agentId,
            input.clientRequestId,
          );
        if (existingAfterConflict) {
          return this.resolveIdempotentInspection(existingAfterConflict, input);
        }
      }
      throw error;
    }

    if (!persistenceResult) {
      if (input.clientRequestId) {
        const existingAfterRace =
          await this.inspectionsRepository.findByClientRequestId(
            occurrenceId,
            agentId,
            input.clientRequestId,
          );
        if (existingAfterRace) {
          return this.resolveIdempotentInspection(existingAfterRace, input);
        }
      }

      throw new ConflictException(
        'Não foi possível concluir a vistoria devido a uma alteração concorrente na ocorrência',
      );
    }

    if (!persistenceResult.created) {
      return this.resolveIdempotentInspection(
        persistenceResult.inspection,
        input,
      );
    }

    return persistenceResult.inspection;
  }

  async findByOccurrenceId(occurrenceId: string): Promise<InspectionEntity[]> {
    const occurrence = await this.occurrencesRepository.findById(occurrenceId);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    return this.inspectionsRepository.findByOccurrenceId(occurrenceId);
  }

  private async validateOccurrenceAndAgentAccess(
    occurrenceId: string,
    agentId: string,
  ): Promise<OccurrenceEntity> {
    const occurrence = await this.occurrencesRepository.findById(occurrenceId);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    await this.validateLoadedOccurrenceAndAgentAccess(
      occurrenceId,
      occurrence,
      agentId,
    );
    return occurrence;
  }

  private async validateLoadedOccurrenceAndAgentAccess(
    occurrenceId: string,
    occurrence: OccurrenceEntity,
    agentId: string,
  ): Promise<void> {
    if (occurrence.archivedAt) {
      throw new ConflictException(
        'Ocorrências arquivadas não podem ser vistoriadas',
      );
    }

    if (
      occurrence.status?.key !== OccurrenceStatusKey.FORWARDED_FOR_INSPECTION
    ) {
      throw new ConflictException(
        'Apenas ocorrências encaminhadas para vistoria (forwarded_for_inspection) podem ser vistoriadas',
      );
    }

    const latestAssignment =
      await this.assignmentsRepository.findLatestByOccurrenceId(occurrenceId);
    if (!latestAssignment || latestAssignment.agentId !== agentId) {
      throw new ForbiddenException(
        'Apenas o agente responsável atribuído à ocorrência pode registrar vistorias',
      );
    }
  }

  private resolveIdempotentInspection(
    existing: InspectionEntity,
    input: InspectionEntity,
  ): InspectionEntity {
    if (!existing.matchesCompletionPayload(input)) {
      throw new ConflictException(
        'O identificador de requisição (clientRequestId) já foi utilizado com conteúdo diferente',
      );
    }

    return existing;
  }

  private isUniqueViolationError(error: unknown): boolean {
    const code =
      (error as { code?: string; cause?: { code?: string } })?.code ??
      (error as { cause?: { code?: string } })?.cause?.code;
    return code === '23505';
  }

  private resolvePendingReschedulingEventKey(
    result: InspectionResult | null,
  ): OccurrenceEventKey {
    switch (result) {
      case InspectionResult.PROPERTY_CLOSED:
        return OccurrenceEventKey.INSPECTION_PROPERTY_CLOSED;
      case InspectionResult.RESIDENT_REFUSED:
        return OccurrenceEventKey.INSPECTION_RESIDENT_REFUSED;
      case InspectionResult.ABANDONED_PROPERTY:
        return OccurrenceEventKey.INSPECTION_ABANDONED_PROPERTY;
      case InspectionResult.RETURN_REQUIRED:
        return OccurrenceEventKey.INSPECTION_RETURN_REQUIRED;
      default:
        throw new InternalServerErrorException(
          'Desfecho de pendência não mapeado para evento de histórico',
        );
    }
  }
}
