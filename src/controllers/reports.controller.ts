import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common';
import type { AuthenticatedUserPayload } from '../common';
import { ExportReportDto, ReportFormat, ReportQueryDto, ReportResponseDto } from '../dtos';
import { ReportGeneratorService } from '../infra';
import { ReportMapper } from '../mappers';
import { OccurrenceService } from '../services';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller()
export class ReportsController {
  constructor(
    private readonly occurrenceService: OccurrenceService,
    private readonly reportMapper: ReportMapper,
    private readonly reportGenerator: ReportGeneratorService,
  ) {}

  @Get('indicators')
  @Roles('manager')
  @ApiOperation({
    summary: 'Consultar indicadores operacionais',
    description: 'Retorna KPIs, distribuição por status e evolução semanal do recorte solicitado.',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Indicadores recuperados com sucesso.', type: ReportResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Filtros de período ou status inválidos.' })
  @ApiResponse({ status: HttpStatus.UNPROCESSABLE_ENTITY, description: 'O relatório excede o limite de ocorrências permitido.' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Token de autenticação não informado ou inválido.' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Usuário autenticado não possui perfil de gestor.' })
  async indicators(
    @CurrentUser() _user: AuthenticatedUserPayload,
    @Query() query: ReportQueryDto,
  ): Promise<ReportResponseDto> {
    const filters = this.createFilters(query);
    const readModel =
      await this.occurrenceService.getOperationalReport(filters);
    return this.reportMapper.toDto(readModel);
  }

  @Post('reports/preview')
  @Roles('manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pré-visualizar um relatório operacional',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Prévia gerada com sucesso.', type: ReportResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Filtros de período ou status inválidos.' })
  @ApiResponse({ status: HttpStatus.UNPROCESSABLE_ENTITY, description: 'O relatório excede o limite de ocorrências permitido.' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Token de autenticação não informado ou inválido.' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Usuário autenticado não possui perfil de gestor.' })
  async preview(
    @CurrentUser() _user: AuthenticatedUserPayload,
    @Body() dto: ReportQueryDto,
  ): Promise<ReportResponseDto> {
    const readModel =
      await this.occurrenceService.getOperationalReport(
        this.createFilters(dto),
      );
    return this.reportMapper.toDto(readModel);
  }

  @Post('reports/export')
  @Roles('manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Exportar relatório operacional em PDF ou CSV',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Arquivo gerado com sucesso.' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Filtros ou formato de exportação inválidos.' })
  @ApiResponse({ status: HttpStatus.UNPROCESSABLE_ENTITY, description: 'O relatório excede o limite de ocorrências permitido.' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Token de autenticação não informado ou inválido.' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Usuário autenticado não possui perfil de gestor.' })
  async export(
    @CurrentUser() _user: AuthenticatedUserPayload,
    @Body() dto: ExportReportDto,
  ): Promise<StreamableFile> {
    const readModel =
      await this.occurrenceService.getOperationalReport(
        this.createFilters(dto),
      );

    if (dto.format === ReportFormat.CSV) {
      const buffer = this.reportGenerator.generateCsv(readModel);
      return new StreamableFile(buffer, {
        type: 'text/csv; charset=utf-8',
        disposition: 'attachment; filename="relatorio-mapeia-focos.csv"',
      });
    }

    const buffer = await this.reportGenerator.generatePdf(readModel);
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: 'attachment; filename="relatorio-mapeia-focos.pdf"',
    });
  }

  private createFilters(dto: ReportQueryDto): {
    startDate?: Date;
    endDate?: Date;
    statusKey?: ReportQueryDto['status'];
  } {
    const startDate = dto.startDate
      ? this.parseDateOnly(dto.startDate, 'A data inicial')
      : undefined;
    const endDate = dto.endDate
      ? this.parseDateOnly(dto.endDate, 'A data final')
      : undefined;

    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException(
        'A data inicial não pode ser posterior à data final',
      );
    }

    return {
      startDate,
      endDate,
      statusKey: dto.status,
    };
  }

  private parseDateOnly(value: string, label: string): Date {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      throw new BadRequestException(`${label} deve estar no formato YYYY-MM-DD`);
    }
    const date = new Date(
      Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
    );
    if (
      date.getUTCFullYear() !== Number(match[1]) ||
      date.getUTCMonth() !== Number(match[2]) - 1 ||
      date.getUTCDate() !== Number(match[3])
    ) {
      throw new BadRequestException(`${label} informada é inválida`);
    }
    return date;
  }
}
