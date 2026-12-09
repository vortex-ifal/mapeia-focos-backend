import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  AssignmentBuilder,
  isFrozenOccurrenceStatus,
  isOccurrenceStatusTransitionAllowed,
  isPriorityAllowedForOccurrenceStatus,
  OccurrenceEventKey,
  OccurrenceHistoryBuilder,
  createPaginationReadModel,
  OccurrenceEntity,
  OccurrencePriority,
  OccurrenceStatusKey,
  type AgentDashboardReadModel,
  type AgentWorklistFilters,
  type HeatmapPointReadModel,
  type ListOccurrencesFilters,
  type NearbyOccurrenceReadModel,
  type OccurrenceCreatedReadModel,
  type OccurrenceDetailReadModel,
  type OccurrenceHistoryReadModel,
  type OccurrenceProtocolStatusReadModel,
  type PaginationReadModel,
  type OperationalReportReadModel,
  type OperationalIndicatorsReadModel,
  type ReportPreviewReadModel,
  type ReportFilters,
  type ResolvedReportFilters,
} from '../entities';
import {
  AssignmentsRepository,
  OccurrenceEventsRepository,
  OccurrencesRepository,
  OccurrenceStatusesRepository,
  UsersRepository,
} from '../repositories';
import { MAX_REPORT_RECORDS, TERRITORIAL_DEFAULT_LIMIT } from '../constants';
import { MediaService } from './media.service';

@Injectable()
export class OccurrenceService {
  constructor(
    private readonly occurrencesRepository: OccurrencesRepository,
    private readonly occurrenceStatusesRepository: OccurrenceStatusesRepository,
    private readonly occurrenceEventsRepository: OccurrenceEventsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly assignmentsRepository: AssignmentsRepository,
    private readonly mediaService: MediaService,
  ) {}

  async create(entity: OccurrenceEntity): Promise<OccurrenceCreatedReadModel> {
    const user = await this.usersRepository.findById(entity.userId);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado no sistema');
    }

    if (!entity.status) {
      const defaultStatus = await this.occurrenceStatusesRepository.findByKey(
        OccurrenceStatusKey.REGISTERED,
      );
      if (!defaultStatus) {
        throw new InternalServerErrorException(
          'Status padrão "registered" não encontrado no sistema',
        );
      }
      entity.status = defaultStatus;
    }

    entity.protocol = await this.generateUniqueProtocol();

    const createdEvent = await this.occurrenceEventsRepository.findByKey(
      OccurrenceEventKey.OCCURRENCE_CREATED,
    );
    if (!createdEvent?.id) {
      throw new InternalServerErrorException(
        'Evento padrão "occurrence_created" não encontrado no sistema',
      );
    }

    const historyEntity = OccurrenceHistoryBuilder.create()
      .withOccurrenceId(entity.id ?? 'pending')
      .withEventId(createdEvent.id)
      .build();

    return this.occurrencesRepository.create(entity, historyEntity);
  }

  async findStatusByProtocol(
    protocol: string,
  ): Promise<OccurrenceProtocolStatusReadModel> {
    const normalizedProtocol = protocol.trim().toLowerCase();
    const readModel =
      await this.occurrencesRepository.findStatusByProtocol(normalizedProtocol);

    if (!readModel) {
      throw new NotFoundException(
        'Ocorrência não encontrada para o protocolo informado',
      );
    }

    return readModel;
  }

  async findById(id: string): Promise<OccurrenceEntity | null> {
    return this.occurrencesRepository.findById(id);
  }

  async findDetailsById(
    id: string,
    requester?: { userId?: string; agentId?: string },
  ): Promise<OccurrenceDetailReadModel> {
    const detail = await this.occurrencesRepository.findDetailsById(id);
    if (!detail) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    if (requester?.userId && detail.occurrence.userId !== requester.userId) {
      throw new ForbiddenException(
        'Você não tem permissão para visualizar esta ocorrência',
      );
    }

    if (requester?.agentId && detail.assignedAgent?.id !== requester.agentId) {
      throw new ForbiddenException(
        'Você não tem permissão para visualizar esta ocorrência',
      );
    }

    if (detail.occurrence.media && detail.occurrence.media.length > 0) {
      await this.mediaService.signMediaList(detail.occurrence.media);
    }

    return detail;
  }

  async findHistoryByOccurrenceId(
    id: string,
  ): Promise<OccurrenceHistoryReadModel[]> {
    const occurrence = await this.occurrencesRepository.findById(id);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    return this.occurrencesRepository.findHistoryByOccurrenceId(id);
  }

  async updateStatus(
    id: string,
    statusKey: OccurrenceStatusKey | string,
    userId: string,
  ): Promise<void> {
    const occurrence = await this.occurrencesRepository.findById(id);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    const currentStatusKey = occurrence.status?.key;
    if (isFrozenOccurrenceStatus(currentStatusKey)) {
      throw new UnprocessableEntityException(
        'Ocorrências rejeitadas ou resolvidas não aceitam novas ações',
      );
    }

    const previousStatusId = occurrence.status?.id;
    if (!previousStatusId) {
      throw new InternalServerErrorException(
        'Status atual da ocorrência não identificado no sistema',
      );
    }

    const newStatus =
      await this.occurrenceStatusesRepository.findByKey(statusKey);
    if (!newStatus || !newStatus.id) {
      throw new InternalServerErrorException(
        'Status informado não encontrado no sistema',
      );
    }

    if (previousStatusId === newStatus.id) {
      throw new ConflictException(
        'A ocorrência já se encontra com o status informado',
      );
    }

    if (
      !isOccurrenceStatusTransitionAllowed(currentStatusKey, newStatus.key)
    ) {
      throw new UnprocessableEntityException(
        `A transição de "${currentStatusKey}" para "${newStatus.key}" não é permitida`,
      );
    }

    const statusUpdatedEvent =
      await this.occurrenceEventsRepository.findByKey(
        OccurrenceEventKey.STATUS_UPDATED,
      );
    if (!statusUpdatedEvent?.id) {
      throw new InternalServerErrorException(
        'Evento "status_updated" não encontrado no sistema',
      );
    }

    const historyEntity = OccurrenceHistoryBuilder.create()
      .withOccurrenceId(id)
      .withEventId(statusUpdatedEvent.id)
      .withUserId(userId)
      .build();

    const updated = await this.occurrencesRepository.updateStatusWithHistory(
      id,
      previousStatusId,
      newStatus.id,
      userId,
      historyEntity,
    );

    if (!updated) {
      throw new ConflictException(
        'O status da ocorrência foi alterado durante a requisição',
      );
    }
  }

  async updatePriority(
    id: string,
    priority: OccurrencePriority,
    userId: string,
  ): Promise<void> {
    const occurrence = await this.occurrencesRepository.findById(id);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    const currentStatusKey = occurrence.status?.key;
    if (isFrozenOccurrenceStatus(currentStatusKey)) {
      throw new UnprocessableEntityException(
        'Ocorrências rejeitadas ou resolvidas não aceitam novas ações',
      );
    }

    if (!isPriorityAllowedForOccurrenceStatus(currentStatusKey)) {
      throw new UnprocessableEntityException(
        'A ocorrência precisa ser validada antes de definir a prioridade',
      );
    }

    const expectedStatusId = occurrence.status?.id;
    if (!expectedStatusId) {
      throw new InternalServerErrorException(
        'Status atual da ocorrência não identificado no sistema',
      );
    }

    const priorityUpdatedEvent =
      await this.occurrenceEventsRepository.findByKey(
        OccurrenceEventKey.PRIORITY_UPDATED,
      );
    if (!priorityUpdatedEvent?.id) {
      throw new InternalServerErrorException(
        'Evento "priority_updated" não encontrado no sistema',
      );
    }

    const historyEntity = OccurrenceHistoryBuilder.create()
      .withOccurrenceId(id)
      .withEventId(priorityUpdatedEvent.id)
      .withUserId(userId)
      .build();

    const updated = await this.occurrencesRepository.updatePriority(
      id,
      expectedStatusId,
      priority,
      historyEntity,
    );

    if (!updated) {
      throw new ConflictException(
        'O status da ocorrência mudou durante a atualização da prioridade',
      );
    }
  }

  async archive(id: string, userId: string): Promise<void> {
    const occurrence = await this.occurrencesRepository.findById(id);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    if (occurrence.archivedAt) {
      throw new ConflictException('A ocorrência já está arquivada');
    }

    if (occurrence.status?.key === OccurrenceStatusKey.RESOLVED) {
      throw new ConflictException(
        'Não é permitido arquivar uma ocorrência resolvida',
      );
    }

    const expectedStatusId = occurrence.status?.id;
    if (!expectedStatusId) {
      throw new InternalServerErrorException(
        'Status atual da ocorrência não identificado no sistema',
      );
    }

    const archiveEvent = await this.occurrenceEventsRepository.findByKey(
      OccurrenceEventKey.OCCURRENCE_ARCHIVED,
    );
    if (!archiveEvent?.id) {
      throw new InternalServerErrorException(
        'Evento "occurrence_archived" não encontrado no sistema',
      );
    }

    const historyEntity = OccurrenceHistoryBuilder.create()
      .withOccurrenceId(id)
      .withEventId(archiveEvent.id)
      .withUserId(userId)
      .build();
    const archived = await this.occurrencesRepository.archiveWithHistory(
      id,
      expectedStatusId,
      historyEntity,
    );

    if (!archived) {
      throw new ConflictException('A ocorrência não pôde ser arquivada');
    }
  }

  async restore(id: string, userId: string): Promise<void> {
    const occurrence = await this.occurrencesRepository.findById(id);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    if (!occurrence.archivedAt) {
      throw new ConflictException('A ocorrência não está arquivada');
    }

    const restoreEvent = await this.occurrenceEventsRepository.findByKey(
      OccurrenceEventKey.OCCURRENCE_RESTORED,
    );
    if (!restoreEvent?.id) {
      throw new InternalServerErrorException(
        'Evento "occurrence_restored" não encontrado no sistema',
      );
    }

    const historyEntity = OccurrenceHistoryBuilder.create()
      .withOccurrenceId(id)
      .withEventId(restoreEvent.id)
      .withUserId(userId)
      .build();
    const restored = await this.occurrencesRepository.restoreWithHistory(
      id,
      historyEntity,
    );

    if (!restored) {
      throw new ConflictException('A ocorrência não pôde ser restaurada');
    }
  }

  async assign(
    occurrenceId: string,
    agentId: string,
    managerId: string,
  ): Promise<void> {
    const occurrence = await this.occurrencesRepository.findById(occurrenceId);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada no sistema');
    }

    const currentStatusKey = occurrence.status?.key;
    if (isFrozenOccurrenceStatus(currentStatusKey)) {
      throw new UnprocessableEntityException(
        'Ocorrências rejeitadas ou resolvidas não aceitam novas ações',
      );
    }

    if (
      !isOccurrenceStatusTransitionAllowed(
        currentStatusKey,
        OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
        'assignment',
      )
    ) {
      throw new UnprocessableEntityException(
        'Somente ocorrências validadas ou pendentes de reprogramação podem ser despachadas para um agente',
      );
    }

    if (occurrence.priority == null) {
      throw new UnprocessableEntityException(
        'Para atribuir um agente é preciso definir a prioridade da ocorrência',
      );
    }

    const previousStatusId = occurrence.status?.id;
    if (!previousStatusId) {
      throw new InternalServerErrorException(
        'Status atual da ocorrência não identificado no sistema',
      );
    }

    const agent = await this.usersRepository.findById(agentId);
    if (!agent) {
      throw new NotFoundException('Agente não encontrado no sistema');
    }

    if (agent.role?.name !== 'agent') {
      throw new ConflictException(
        'O usuário informado não possui perfil de agente',
      );
    }

    if (!agent.isActive) {
      throw new ConflictException('O agente informado está desativado');
    }

    const newStatus = await this.occurrenceStatusesRepository.findByKey(
      OccurrenceStatusKey.FORWARDED_FOR_INSPECTION,
    );
    if (!newStatus?.id) {
      throw new InternalServerErrorException(
        'Status "forwarded_for_inspection" não encontrado no sistema',
      );
    }

    const assignmentEntity = AssignmentBuilder.create()
      .withOccurrenceId(occurrenceId)
      .withAgentId(agentId)
      .withAssignedByManagerId(managerId)
      .build();

    const agentAssignedEvent =
      await this.occurrenceEventsRepository.findByKey(
        OccurrenceEventKey.AGENT_ASSIGNED,
      );
    if (!agentAssignedEvent?.id) {
      throw new InternalServerErrorException(
        'Evento "agent_assigned" não encontrado no sistema',
      );
    }

    const historyEntity = OccurrenceHistoryBuilder.create()
      .withOccurrenceId(occurrenceId)
      .withEventId(agentAssignedEvent.id)
      .withUserId(managerId)
      .build();

    const success = await this.assignmentsRepository.createWithStatusUpdate(
      assignmentEntity,
      previousStatusId,
      newStatus.id,
      historyEntity,
    );

    if (!success) {
      throw new ConflictException(
        'A ocorrência mudou durante a atribuição do agente',
      );
    }
  }

  async softDelete(id: string): Promise<boolean> {
    return this.occurrencesRepository.softDelete(id);
  }

  async findAll(
    page: number,
    pageSize: number,
    filters?: ListOccurrencesFilters,
  ): Promise<PaginationReadModel<OccurrenceEntity>> {
    const { items, total } = await this.occurrencesRepository.findAll(
      page,
      pageSize,
      filters,
    );
    return createPaginationReadModel(items, page, pageSize, total);
  }

  async getOperationalIndicators(
    filters: ReportFilters,
  ): Promise<OperationalIndicatorsReadModel> {
    return this.occurrencesRepository.findOperationalIndicators(
      this.normalizeReportFilters(filters),
    );
  }

  async getReportPreview(
    filters: ReportFilters,
  ): Promise<ReportPreviewReadModel> {
    const { kpis, statusDistribution } =
      await this.getOperationalIndicators(filters);
    return { kpis, statusDistribution };
  }

  async getOperationalReport(
    filters: ReportFilters,
  ): Promise<OperationalReportReadModel> {
    const normalizedFilters = this.normalizeReportFilters(filters);
    const indicators =
      await this.occurrencesRepository.findOperationalIndicators(
        normalizedFilters,
      );

    if (indicators.kpis.totalOccurrences > MAX_REPORT_RECORDS) {
      throw new UnprocessableEntityException(
        `O relatório excede o limite de ${MAX_REPORT_RECORDS} ocorrências. Reduza o período ou refine os filtros`,
      );
    }

    const records =
      await this.occurrencesRepository.findOperationalReportRecords(
        normalizedFilters,
      );
    if (records.length > MAX_REPORT_RECORDS) {
      throw new UnprocessableEntityException(
        `O relatório excede o limite de ${MAX_REPORT_RECORDS} ocorrências. Reduza o período ou refine os filtros`,
      );
    }

    return { ...indicators, records };
  }

  async findTerritorialContext(
    id: string,
    radiusMeters: number,
    limit: number = TERRITORIAL_DEFAULT_LIMIT,
  ): Promise<NearbyOccurrenceReadModel[]> {
    const occurrence = await this.occurrencesRepository.findById(id);
    if (!occurrence) {
      throw new NotFoundException('Ocorrência não encontrada');
    }

    if (occurrence.latitude === null || occurrence.longitude === null) {
      throw new UnprocessableEntityException(
        'A ocorrência não possui coordenadas para calcular o contexto territorial',
      );
    }

    return this.occurrencesRepository.findNearby(
      occurrence.latitude,
      occurrence.longitude,
      radiusMeters,
      limit,
      id,
    );
  }

  async getAgentDashboard(agentId: string): Promise<AgentDashboardReadModel> {
    const agent = await this.usersRepository.findById(agentId);
    if (!agent) {
      throw new NotFoundException('Agente não encontrado no sistema');
    }

    if (agent.role?.name !== 'agent') {
      throw new ConflictException(
        'O usuário informado não possui perfil de agente',
      );
    }

    return this.occurrencesRepository.findAgentDashboard(agentId);
  }

  async findAssignedToAgent(
    agentId: string,
    filters?: AgentWorklistFilters,
  ): Promise<OccurrenceEntity[]> {
    const agent = await this.usersRepository.findById(agentId);
    if (!agent) {
      throw new NotFoundException('Agente não encontrado no sistema');
    }

    if (agent.role?.name !== 'agent') {
      throw new ConflictException(
        'O usuário informado não possui perfil de agente',
      );
    }

    return this.occurrencesRepository.findAssignedToAgent(agentId, filters);
  }

  async findHeatmapPoints(): Promise<HeatmapPointReadModel[]> {
    return this.occurrencesRepository.findHeatmapPoints();
  }

  private normalizeReportFilters(
    filters: ReportFilters,
  ): ResolvedReportFilters {
    const endDate = this.toUtcDateOnly(
      filters.endDate ?? this.getCurrentReportDate(),
    );
    return {
      startDate: this.toUtcDateOnly(
        filters.startDate ?? this.getDefaultReportStart(endDate),
      ),
      endDate,
      statusKey: filters.statusKey,
      region: filters.region?.trim() || undefined,
    };
  }

  private getCurrentReportDate(): Date {
    const dateParts = new Map(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
        .formatToParts(new Date())
        .map(({ type, value }) => [type, value]),
    );
    const year = Number(dateParts.get('year'));
    const month = Number(dateParts.get('month'));
    const day = Number(dateParts.get('day'));
    return new Date(Date.UTC(year, month - 1, day));
  }

  private toUtcDateOnly(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  }

  private getDefaultReportStart(endDate: Date): Date {
    const endUtc = new Date(
      Date.UTC(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth(),
        endDate.getUTCDate(),
      ),
    );
    const daysSinceMonday = (endUtc.getUTCDay() + 6) % 7;
    const monday = new Date(
      endUtc.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000,
    );
    return new Date(monday.getTime() - 35 * 24 * 60 * 60 * 1000);
  }

  private async generateUniqueProtocol(): Promise<string> {
    const maxAttempts = 10;
    for (let attempts = 0; attempts < maxAttempts; attempts++) {
      const candidate = this.generateRandomProtocol();
      const existing =
        await this.occurrencesRepository.findStatusByProtocol(candidate);
      if (!existing) {
        return candidate;
      }
    }

    throw new InternalServerErrorException(
      'Falha ao gerar protocolo único para a ocorrência',
    );
  }

  private generateRandomProtocol(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const bytes = randomBytes(5);
    let result = '';
    for (let i = 0; i < 5; i++) {
      result += chars[bytes[i] % chars.length];
    }
    return result;
  }
}
