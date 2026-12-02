import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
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
  OccurrenceResponseDto,
  PaginationQueryDto,
  PaginationResponseDto,
  UpdateUserPasswordDto,
  UpdateUserProfileDto,
  UserProfileResponseDto,
} from '../dtos';
import type { ListOccurrencesFilters } from '../entities';
import { OccurrenceMapper, UserMapper } from '../mappers';
import { OccurrenceService, UserService } from '../services';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly occurrenceService: OccurrenceService,
    private readonly occurrenceMapper: OccurrenceMapper,
    private readonly userService: UserService,
    private readonly userMapper: UserMapper,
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

  @Get('profile')
  @Roles('citizen')
  @ApiOperation({
    summary: 'Consultar perfil do cidadão autenticado',
    description:
      'Retorna o identificador, nome de exibição e e-mail do cidadão autenticado, omitindo dados sensíveis como CPF e senha.',
  })
  @ApiOkResponse({
    description: 'Perfil do cidadão recuperado com sucesso.',
    type: UserProfileResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Usuário não encontrado no sistema.',
  })
  async getProfile(
    @CurrentUser() user: AuthenticatedUserPayload,
  ): Promise<UserProfileResponseDto> {
    const profile = await this.userService.findProfileById(user.sub);
    return this.userMapper.toProfileDto(profile);
  }

  @Patch('profile')
  @Roles('citizen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Atualizar nome de exibição do cidadão autenticado',
    description:
      'Atualiza exclusivamente o nome de exibição do cidadão autenticado. O e-mail e demais dados cadastrais não podem ser alterados por esta rota.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Perfil do cidadão atualizado com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Dados inválidos ou tentativa de envio de campos não permitidos.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Usuário não encontrado no sistema.',
  })
  async updateProfile(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: UpdateUserProfileDto,
  ): Promise<void> {
    await this.userService.updateProfileName(user.sub, dto.name);
  }

  @Patch('password')
  @Roles('citizen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Alterar senha do cidadão autenticado',
    description:
      'Valida a senha atual via bcrypt, exige no mínimo 8 caracteres para a nova senha e atualiza o hash no banco de dados.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Senha atualizada com sucesso.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Dados inválidos ou tentativa de envio de campos não permitidos.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token ausente/inválido ou senha atual incorreta.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Usuário não encontrado no sistema.',
  })
  async updatePassword(
    @CurrentUser() user: AuthenticatedUserPayload,
    @Body() dto: UpdateUserPasswordDto,
  ): Promise<void> {
    await this.userService.updatePassword(
      user.sub,
      dto.currentPassword,
      dto.newPassword,
    );
  }
}
