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
import { CurrentUser, Roles } from '../common';
import type { AuthenticatedUserPayload } from '../common';
import {
  OccurrenceResponseDto,
  PaginationQueryDto,
  PaginationResponseDto,
} from '../dtos';
import type { ListOccurrencesFilters } from '../entities';
import { OccurrenceMapper } from '../mappers';
import { OccurrenceService } from '../services';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly occurrenceService: OccurrenceService,
    private readonly occurrenceMapper: OccurrenceMapper,
  ) {}

  @Get('occurrences')
  @Roles('citizen')
  @ApiOperation({
    summary: 'Listar ocorrências do cidadão autenticado',
    description:
      'Retorna a lista paginada de ocorrências ativas registradas pelo cidadão autenticado, ordenadas das mais recentes para as mais antigas.',
  })
  @ApiExtraModels(PaginationResponseDto, OccurrenceResponseDto)
  @ApiOkResponse({
    description: 'Lista paginada de ocorrências do cidadão recuperada com sucesso.',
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
      'Parâmetros de paginação inválidos (ex.: página menor que 1 ou tamanho de página fora do limite).',
  })
  async findMyOccurrences(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginationResponseDto<OccurrenceResponseDto>> {
    const filters: ListOccurrencesFilters = {
      userId: user.sub,
    };

    const paginatedReadModel = await this.occurrenceService.findAll(
      query.page,
      query.pageSize,
      filters,
    );

    return this.occurrenceMapper.toPaginatedListDto(paginatedReadModel);
  }
}
