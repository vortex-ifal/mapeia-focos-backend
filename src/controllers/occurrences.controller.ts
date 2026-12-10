import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser, Public, Roles } from '../common';
import type { AuthenticatedUserPayload } from '../common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { type ListOccurrencesFilters } from '../entities';
import {
  AssignOccurrenceDto,
  CompleteInspectionDto,
  CreateOccurrenceDto,
  CreateOccurrenceResponseDto,
  FindAllOccurrencesQueryDto,
  HeatmapResponseDto,
  InspectionResponseDto,
  OccurrenceDetailResponseDto,
  OccurrenceHistoryResponseDto,
  OccurrenceProtocolStatusResponseDto,
  OccurrenceResponseDto,
  PaginationResponseDto,
  ProtocolParamDto,
  SaveInspectionDraftDto,
  TerritorialContextQueryDto,
  TerritorialContextResponseDto,
  UpdateOccurrencePriorityDto,
  UpdateOccurrenceStatusDto,
  UploadMediaResponseDto,
  UuidParamDto,
} from '../dtos';
import { InspectionMapper, MediaMapper, OccurrenceMapper } from '../mappers';
import { InspectionService, MediaService, OccurrenceService } from '../services';

@ApiTags('Occurrences')
@Controller('occurrences')
export class OccurrencesController {
  constructor(
    private readonly occurrenceService: OccurrenceService,
    private readonly occurrenceMapper: OccurrenceMapper,
    private readonly mediaService: MediaService,
    private readonly mediaMapper: MediaMapper,
    private readonly inspectionService: InspectionService,
    private readonly inspectionMapper: InspectionMapper,
  ) {}

  @Post()
  @ApiBearerAuth()
  @Roles('citizen', 'agent')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar uma nova ocorrência ou foco de vetor',
    description:
      'Cria uma nova ocorrência de foco (ex.: dengue) no sistema a partir dos dados informados pelo cidadão ou agente.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Ocorrência registrada com sucesso.',
    type: CreateOccurrenceResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Dados da requisição inválidos (ex.: validações de campos ou coordenadas).',
  })
  async create(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: CreateOccurrenceDto,
  ): Promise<CreateOccurrenceResponseDto> {
    const domainEntity = this.occurrenceMapper.toDomainFromDto(
      dto,
      user.sub,
    );
    const createdOccurrence = await this.occurrenceService.create(domainEntity);
    return this.occurrenceMapper.toCreateResponseDto(createdOccurrence);
  }

  @Get()
  @ApiBearerAuth()
  @Roles('manager')
  @ApiOperation({
    summary: 'Listar ocorrências com paginação e filtros',
    description:
      'Retorna a lista paginada de ocorrências ativas no sistema, ordenadas pelas mais recentes. Permite filtrar por chave de status, prioridade, endereço (bairro ou logradouro) e agente atribuído.',
  })
  @ApiExtraModels(PaginationResponseDto, OccurrenceResponseDto)
  @ApiOkResponse({
    description: 'Lista paginada de ocorrências recuperada com sucesso.',
    schema: {
      allOf: [
        { $ref: getSchemaPath(PaginationResponseDto) },
        {
          properties: {
            data: {
              type: 'array',
              items: { $ref: getSchemaPath(OccurrenceResponseDto) },
            },
          },
        },
      ],
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Parâmetros de paginação ou filtro inválidos (ex.: página menor que 1, chave de status inexistente ou prioridade inválida).',
  })
  async findAll(
    @Query() query: FindAllOccurrencesQueryDto,
  ): Promise<PaginationResponseDto<OccurrenceResponseDto>> {
    const filters: ListOccurrencesFilters = {
      statusKey: query.statusKey,
      priority: query.priority,
      address: query.address,
      agentId: query.agentId,
    };

    const paginatedReadModel = await this.occurrenceService.findAll(
      query.page,
      query.pageSize,
      filters,
    );

    return this.occurrenceMapper.toPaginatedListDto(paginatedReadModel);
  }

  @Get('protocol/:protocol')
  @Public()
  @ApiOperation({
    summary: 'Consultar status de ocorrência por protocolo',
    description:
      'Retorna o status atual de uma ocorrência através de seu código de protocolo alfanumérico de 5 caracteres.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Status da ocorrência recuperado com sucesso.',
    type: OccurrenceProtocolStatusResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Parâmetro de protocolo inválido (deve conter exatamente 5 caracteres alfanuméricos).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada para o protocolo informado.',
  })
  async getStatusByProtocol(
    @Param() params: ProtocolParamDto,
  ): Promise<OccurrenceProtocolStatusResponseDto> {
    const readModel = await this.occurrenceService.findStatusByProtocol(
      params.protocol,
    );
    return this.occurrenceMapper.toStatusDto(readModel);
  }

  @Get('heatmap')
  @Public()
  @ApiOperation({
    summary: 'Coordenadas para mapa de calor de risco',
    description:
      'Retorna todas as coordenadas de ocorrências confirmadas e ativas (status accepted, forwarded_for_inspection ou pending_rescheduling) ' +
      'com localização disponível para renderização da camada de calor no painel do gestor.',
  })
  @ApiOkResponse({
    description: 'Pontos do heatmap retornados com sucesso.',
    type: HeatmapResponseDto,
  })
  async getHeatmap(): Promise<HeatmapResponseDto> {
    const points = await this.occurrenceService.findHeatmapPoints();
    return this.occurrenceMapper.toHeatmapResponseDto(points);
  }

  @Get(':id/territorial-context')
  @ApiBearerAuth()
  @Roles('manager', 'agent')
  @ApiOperation({
    summary: 'Contexto territorial de uma ocorrência',
    description:
      'Retorna as ocorrências em um raio (metros) ao redor da ocorrência analisada, sem dados pessoais.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: TerritorialContextResponseDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetro ID inválido (deve ser um UUID válido).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'A ocorrência não possui coordenadas.',
  })
  async findTerritorialContext(
    @Param() params: UuidParamDto,
    @Query() query: TerritorialContextQueryDto,
  ): Promise<TerritorialContextResponseDto> {
    const nearby = await this.occurrenceService.findTerritorialContext(
      params.id,
      query.radius,
      query.limit,
    );
    return this.occurrenceMapper.toTerritorialContextDto(nearby, query.radius);
  }

  @Get(':id')
  @ApiBearerAuth()
  @Roles('manager', 'agent', 'citizen')
  @ApiOperation({
    summary: 'Buscar detalhes de uma ocorrência por ID',
    description:
      'Retorna os dados detalhados da ocorrência ativa, suas mídias anexadas e a linha do tempo de eventos/status, omitindo dados sensíveis do cidadão (user_id). Cidadãos só acessam ocorrências próprias e agentes só acessam ocorrências atribuídas a eles.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Detalhes da ocorrência recuperados com sucesso.',
    type: OccurrenceDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetro ID inválido (deve ser um UUID válido).',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Usuário sem permissão para visualizar esta ocorrência (ocorrência de terceiro ou não atribuída ao agente).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  async findById(
    @Param() params: UuidParamDto,
    @CurrentUser() user: AuthenticatedUserPayload,
  ): Promise<OccurrenceDetailResponseDto> {
    const requester =
      user.role === 'citizen'
        ? { userId: user.sub }
        : user.role === 'agent'
          ? { agentId: user.sub }
          : undefined;

    const detail = await this.occurrenceService.findDetailsById(
      params.id,
      requester,
    );
    return this.occurrenceMapper.toDetailsDto(detail);
  }

  @Post(':id/media')
  @ApiBearerAuth()
  @Roles('citizen', 'agent')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Fazer upload de mídias para uma ocorrência',
    description:
      'Envia até 3 arquivos vinculados à ocorrência especificada (máximo 10MB por arquivo).',
  })
  @ApiConsumes('multipart/form-data')
  @ApiParam({
    name: 'id',
    description: 'Identificador único (UUID) da ocorrência',
    example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
          description: 'Lista de arquivos de mídia (máx. 3)',
        },
      },
      required: ['files'],
    },
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Mídias enviadas com sucesso.',
    type: [UploadMediaResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Nenhum arquivo enviado ou limites excedidos.',
  })
  @UseInterceptors(
    FilesInterceptor('files', 3, {
      storage: memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
    }),
  )
  async uploadMedia(
    @Param() params: UuidParamDto,
    @UploadedFiles() files: Express.Multer.File[],
  ): Promise<UploadMediaResponseDto[]> {
    if (!files || files.length === 0) {
      throw new BadRequestException('Nenhum arquivo enviado');
    }

    const results: UploadMediaResponseDto[] = [];

    for (const file of files) {
      const entity = await this.mediaService.uploadMedia(params.id, file);
      results.push(this.mediaMapper.toDto(entity));
    }

    return results;
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @Roles('manager')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Atualizar status de uma ocorrência',
    description:
      'Atualiza o status de uma ocorrência ativa conforme as transições permitidas pelo fluxo.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Status da ocorrência atualizado com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Parâmetros ou corpo da requisição inválidos (ex.: ID não é um UUID ou chave de status vazia).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'A ocorrência já se encontra com o status informado ou mudou durante a atualização.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'A ocorrência está congelada ou a transição de status não é permitida.',
  })
  async updateStatus(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
    @Body() dto: UpdateOccurrenceStatusDto,
  ): Promise<void> {
    await this.occurrenceService.updateStatus(
      params.id,
      dto.statusKey,
      user.sub,
    );
  }

  @Patch(':id/archive')
  @ApiBearerAuth()
  @Roles('manager')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Arquivar uma ocorrência',
    description:
      'Arquiva administrativamente uma ocorrência não resolvida, sem alterar seu status.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Ocorrência arquivada com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'O identificador da ocorrência informado não é um UUID válido.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'A ocorrência já está arquivada ou está resolvida e não pode ser arquivada.',
  })
  async archive(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
  ): Promise<void> {
    await this.occurrenceService.archive(params.id, user.sub);
  }

  @Patch(':id/restore')
  @ApiBearerAuth()
  @Roles('manager')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Restaurar uma ocorrência arquivada',
    description:
      'Remove o arquivamento administrativo, mantendo o status atual da ocorrência.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Ocorrência restaurada com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'O identificador da ocorrência informado não é um UUID válido.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'A ocorrência não está arquivada.',
  })
  async restore(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
  ): Promise<void> {
    await this.occurrenceService.restore(params.id, user.sub);
  }

  @Patch(':id/priority')
  @ApiBearerAuth()
  @Roles('manager')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Definir prioridade de uma ocorrência',
    description:
      'Atualiza o nível de prioridade (low, medium, high) de uma ocorrência validada (accepted) ou pendente de reprogramação (pending_rescheduling).',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Prioridade da ocorrência atualizada com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Parâmetros ou corpo da requisição inválidos (ex.: ID não é um UUID ou valor de prioridade inválido).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'O status da ocorrência mudou durante a atualização da prioridade.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'A ocorrência precisa estar validada, em vistoria ou pendente de reprogramação, e não pode estar congelada.',
  })
  async updatePriority(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
    @Body() dto: UpdateOccurrencePriorityDto,
  ): Promise<void> {
    await this.occurrenceService.updatePriority(
      params.id,
      dto.priority,
      user.sub,
    );
  }

  @Patch(':id/assign')
  @ApiBearerAuth()
  @Roles('manager')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Despachar ocorrência para um agente',
    description:
      'Associa um agente a uma ocorrência validada (accepted) ou pendente de reprogramação (pending_rescheduling) com prioridade definida, atualiza seu status para "forwarded_for_inspection" e registra o despacho no histórico.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Ocorrência despachada para o agente com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Parâmetros ou corpo da requisição inválidos (ex.: ID não é um UUID válido).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência ou agente não encontrado no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'A ocorrência mudou durante a atribuição, o usuário informado não possui perfil de agente ou o agente está desativado.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'A ocorrência deve estar validada (accepted) ou pendente de reprogramação (pending_rescheduling), ter prioridade definida e não pode estar congelada.',
  })
  async assign(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
    @Body() dto: AssignOccurrenceDto,
  ): Promise<void> {
    await this.occurrenceService.assign(
      params.id,
      dto.agentId,
      user.sub,
    );
  }

  @Get(':id/history')
  @ApiBearerAuth()
  @Roles('manager')
  @ApiOperation({
    summary: 'Consultar linha do tempo de uma ocorrência',
    description:
      'Retorna a lista cronológica de todos os eventos registrados no ciclo de vida da ocorrência (criação, atualizações de status, prioridade e despachos).',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Linha do tempo da ocorrência retornada com sucesso.',
    type: [OccurrenceHistoryResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetro de rota inválido (ex.: ID não é um UUID válido).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  async findHistory(
    @Param() params: UuidParamDto,
  ): Promise<OccurrenceHistoryResponseDto[]> {
    const history = await this.occurrenceService.findHistoryByOccurrenceId(
      params.id,
    );
    return history.map((item) =>
      this.occurrenceMapper.toHistoryResponseDto(item),
    );
  }

  @Put(':id/inspections/draft')
  @ApiBearerAuth()
  @Roles('agent')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Salvar ou atualizar rascunho de vistoria',
    description:
      'Salva ou atualiza o rascunho ativo da vistoria realizada pelo agente atribuído à ocorrência, preservando a data inicial (inspectedAt) sem alterar o status da ocorrência.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rascunho de vistoria salvo com sucesso.',
    type: InspectionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetros ou corpo da requisição inválidos.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'O agente autenticado não está atribuído a esta ocorrência.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'A ocorrência está arquivada ou não se encontra encaminhada para vistoria.',
  })
  async saveInspectionDraft(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
    @Body() dto: SaveInspectionDraftDto,
  ): Promise<InspectionResponseDto> {
    const draftEntity = this.inspectionMapper.toDomainFromDraftDto(
      params.id,
      user.sub,
      dto,
    );
    const saved = await this.inspectionService.saveDraft(
      params.id,
      user.sub,
      draftEntity,
    );
    return this.inspectionMapper.toDto(saved);
  }

  @Get(':id/inspections/draft')
  @ApiBearerAuth()
  @Roles('agent')
  @ApiOperation({
    summary: 'Consultar rascunho de vistoria do agente',
    description:
      'Recupera o rascunho ativo da vistoria do agente autenticado para pré-preenchimento do formulário em campo.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rascunho de vistoria recuperado com sucesso.',
    type: InspectionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetro de rota inválido (ex.: ID não é um UUID válido).',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'O agente autenticado não está atribuído a esta ocorrência.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência ou rascunho de vistoria não encontrado.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'A ocorrência está arquivada ou não se encontra encaminhada para vistoria.',
  })
  async getInspectionDraft(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
  ): Promise<InspectionResponseDto> {
    const draft = await this.inspectionService.getDraft(params.id, user.sub);
    return this.inspectionMapper.toDto(draft);
  }

  @Post(':id/inspections')
  @ApiBearerAuth()
  @Roles('agent')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Concluir vistoria com definição de desfecho (idempotente)',
    description:
      'Finaliza a vistoria (promovendo o rascunho existente ou criando novo registro) com idempotência baseada em "clientRequestId" e preservação do horário real em campo via "performedAt" (mantendo "receivedAt" no servidor). ' +
      'Reenvios com o mesmo "clientRequestId" e mesmo conteúdo retornam a vistoria original sem duplicar registros, histórico ou alterar status novamente; reutilizar o mesmo "clientRequestId" com conteúdo divergente retorna 409 Conflict. ' +
      'Comportamento por desfecho: "focus_eliminated" atualiza a ocorrência para "resolved" e registra o evento "inspection_performed"; ' +
      '"property_closed", "resident_refused", "abandoned_property" e "return_required" atualizam para "pending_rescheduling" e registram o motivo específico no histórico; ' +
      '"larvicide_applied" conclui a vistoria mantendo a ocorrência em "forwarded_for_inspection" sem transição automática de status.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description:
      'Vistoria concluída com sucesso ou registro original reutilizado em reenvio idempotente com o mesmo clientRequestId e mesmo conteúdo.',
    type: InspectionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Parâmetros ou dados da vistoria inválidos (ex.: clientRequestId não é UUID, performedAt fora do formato ISO 8601 com fuso horário ou campos obrigatórios ausentes).',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'O agente autenticado não está atribuído a esta ocorrência.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'O clientRequestId já foi utilizado com conteúdo diferente, a ocorrência está arquivada, não está encaminhada para vistoria ou sofreu alteração concorrente.',
  })
  async completeInspection(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Param() params: UuidParamDto,
    @Body() dto: CompleteInspectionDto,
  ): Promise<InspectionResponseDto> {
    const inspectionEntity = this.inspectionMapper.toDomainFromCompleteDto(
      params.id,
      user.sub,
      dto,
    );
    const completed = await this.inspectionService.complete(
      params.id,
      user.sub,
      inspectionEntity,
    );
    return this.inspectionMapper.toDto(completed);
  }

  @Get(':id/inspections')
  @ApiBearerAuth()
  @Roles('agent', 'manager')
  @ApiOperation({
    summary: 'Listar vistorias de uma ocorrência',
    description:
      'Retorna todas as vistorias registradas para a ocorrência informada, ordenadas da mais recente para a mais antiga.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lista de vistorias da ocorrência retornada com sucesso.',
    type: [InspectionResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetro de rota inválido (ex.: ID não é um UUID válido).',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Ocorrência não encontrada no sistema.',
  })
  async findInspections(
    @Param() params: UuidParamDto,
  ): Promise<InspectionResponseDto[]> {
    const inspections = await this.inspectionService.findByOccurrenceId(
      params.id,
    );
    return inspections.map((inspection) =>
      this.inspectionMapper.toDto(inspection),
    );
  }
}
