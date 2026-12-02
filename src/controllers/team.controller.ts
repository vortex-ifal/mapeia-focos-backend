import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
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
  ListTeamMembersQueryDto,
  PaginationResponseDto,
  TeamMemberResponseDto,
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
}
