import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import { Roles } from '../common';
import {
  CreatedResponseDto,
  CreateTeamMemberDto,
  ListTeamMembersQueryDto,
  PaginationResponseDto,
  TeamMemberDetailResponseDto,
  TeamMemberResponseDto,
  UuidParamDto,
} from '../dtos';
import type { ListTeamMembersFilters } from '../entities';
import { UserMapper } from '../mappers';
import { UserService } from '../services';

@ApiTags('Team')
@ApiBearerAuth()
@Roles('manager')
@Controller('team')
export class TeamController {
  constructor(
    private readonly userService: UserService,
    private readonly userMapper: UserMapper,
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
      'e garantindo unicidade de e-mail e CPF.',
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
    description: 'E-mail ou CPF já cadastrado no sistema.',
  })
  async create(
    @Body() dto: CreateTeamMemberDto,
  ): Promise<CreatedResponseDto> {
    const domainEntity = this.userMapper.toDomainFromDto(dto);
    const id = await this.userService.create(domainEntity);
    return this.userMapper.toCreatedDto(id);
  }
}
