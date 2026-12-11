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
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common';
import type { AuthenticatedUserPayload } from '../common';
import {
  CreatedResponseDto,
  CreateTeamMemberDto,
  ListTeamMembersQueryDto,
  PaginationResponseDto,
  TeamMemberDetailResponseDto,
  TeamMemberResponseDto,
  TerritoryResponseDto,
  UpdateTeamMemberDto,
  UuidParamDto,
} from '../dtos';
import type { ListTeamMembersFilters } from '../entities';
import { TerritoryMapper, UserMapper } from '../mappers';
import { UserService } from '../services';

@ApiTags('Team')
@ApiBearerAuth()
@Roles('manager')
@Controller('team')
export class TeamController {
  constructor(
    private readonly userService: UserService,
    private readonly userMapper: UserMapper,
    private readonly territoryMapper: TerritoryMapper,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Listar profissionais da equipe',
    description:
      'Retorna a lista paginada de profissionais internos cadastrados (agentes e gestores, ativos e desativados), ' +
      'ordenados alfabeticamente por nome, com filtro opcional por nome ou e-mail e contagem de tarefas ativas.',
  })
  @ApiExtraModels(PaginationResponseDto, TeamMemberResponseDto)
  @ApiOkResponse({
    description: 'Lista paginada da equipe recuperada com sucesso.',
    schema: {
      allOf: [
        { $ref: getSchemaPath(PaginationResponseDto) },
        {
          properties: {
            data: {
              type: 'array',
              items: { $ref: getSchemaPath(TeamMemberResponseDto) },
            },
          },
        },
      ],
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Parâmetros de paginação ou filtro inválidos.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Acesso restrito a usuários com perfil de gestão.',
  })
  async findAll(
    @Query() query: ListTeamMembersQueryDto,
  ): Promise<PaginationResponseDto<TeamMemberResponseDto>> {
    const filters: ListTeamMembersFilters = {
      search: query.search,
    };

    const paginatedReadModel = await this.userService.findTeamMembers(
      query.page,
      query.pageSize,
      filters,
    );

    return this.userMapper.toPaginatedTeamMembersDto(paginatedReadModel);
  }

  @Get('territories')
  @ApiOperation({
    summary: 'Listar territórios de atuação disponíveis',
    description:
      'Retorna a lista de territórios (bairros de Arapiraca) disponíveis para vinculação de agentes de endemias, ordenados alfabeticamente por nome.',
  })
  @ApiOkResponse({
    description: 'Lista de territórios recuperada com sucesso.',
    type: [TerritoryResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Acesso restrito a usuários com perfil de gestão.',
  })
  async findTerritories(): Promise<TerritoryResponseDto[]> {
    const territories = await this.userService.findTerritories();
    return territories.map((territory) => this.territoryMapper.toDto(territory));
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar detalhes de um profissional da equipe',
    description:
      'Retorna os detalhes completos de um profissional interno cadastrado (agente ou gestor, ativo ou desativado) ' +
      'e a lista de suas atribuições atuais em andamento.',
  })
  @ApiOkResponse({
    description: 'Detalhes do profissional recuperados com sucesso.',
    type: TeamMemberDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Identificador (UUID) do profissional inválido.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Acesso restrito a usuários com perfil de gestão.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Profissional não encontrado na equipe.',
  })
  async findOne(
    @Param() params: UuidParamDto,
  ): Promise<TeamMemberDetailResponseDto> {
    const member = await this.userService.findTeamMemberById(params.id);
    return this.userMapper.toTeamMemberDetailDto(member);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Provisionar novo profissional na equipe',
    description:
      'Cadastra uma nova conta interna de profissional (agente ou gestor), aplicando hash na senha e no CPF, ' +
      'garantindo unicidade global de e-mail e no máximo uma conta interna por CPF.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Profissional cadastrado com sucesso.',
    type: CreatedResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Dados da requisição inválidos.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Acesso restrito a usuários com perfil de gestão.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'E-mail já cadastrado ou CPF já vinculado a uma conta interna da equipe.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Território de atuação informado não encontrado.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'Regra de território violada (território obrigatório para agentes e não permitido para gestores).',
  })
  async create(
    @Body() dto: CreateTeamMemberDto,
  ): Promise<CreatedResponseDto> {
    const domainEntity = this.userMapper.toDomainFromDto(dto);
    const id = await this.userService.create(domainEntity);
    return this.userMapper.toCreatedDto(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Atualizar dados cadastrais e perfil de um profissional da equipe',
    description:
      'Atualiza parcialmente nome, e-mail, senha e/ou perfil de acesso (agente ou gestor) de um profissional interno existente. ' +
      'Impede que o gestor autenticado altere o próprio perfil de acesso e garante unicidade de e-mail.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Profissional atualizado com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Identificador (UUID) inválido, dados inválidos ou nenhum campo informado para atualização.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Acesso restrito a gestores ou tentativa de alterar o próprio perfil de acesso.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Profissional não encontrado na equipe.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'E-mail já cadastrado no sistema.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description:
      'Regra de território violada (território obrigatório para agentes e não permitido para gestores).',
  })
  async update(
    @Param() params: UuidParamDto,
    @Body() dto: UpdateTeamMemberDto,
    @CurrentUser() user: AuthenticatedUserPayload,
  ): Promise<void> {
    if (
      dto.name === undefined &&
      dto.email === undefined &&
      dto.password === undefined &&
      dto.role === undefined &&
      dto.territoryId === undefined
    ) {
      throw new BadRequestException(
        'Informe ao menos um campo para atualização',
      );
    }

    const domainEntity = this.userMapper.toDomainFromUpdateDto(dto);
    await this.userService.updateTeamMember(user.sub, params.id, domainEntity);
  }

  @Patch(':id/deactivate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Desativar conta de um profissional da equipe',
    description:
      'Realiza a desativação lógica (isActive = false) de um profissional interno (agente ou gestor), ' +
      'bloqueando novos logins sem excluir o registro nem desvincular o histórico operacional. ' +
      'Impede que o gestor autenticado desative a própria conta.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Profissional desativado com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Identificador (UUID) do profissional inválido.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Acesso restrito a gestores ou tentativa de desativar a própria conta.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Profissional não encontrado na equipe.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Profissional já está desativado.',
  })
  async deactivate(
    @Param() params: UuidParamDto,
    @CurrentUser() user: AuthenticatedUserPayload,
  ): Promise<void> {
    await this.userService.deactivateTeamMember(user.sub, params.id);
  }
}
