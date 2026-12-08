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
import { Roles } from '../common';
import {
  ExportReportDto,
  ReportIndicatorsResponseDto,
  ReportPreviewResponseDto,
  ReportQueryDto,
} from '../dtos';
import type { ReportFilters } from '../entities';
import { ReportMapper } from '../mappers';
import { ReportService } from '../services';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller()
export class ReportsController {
  constructor(
    private readonly reportService: ReportService,
    private readonly reportMapper: ReportMapper,
  ) {}

  @Get('indicators')
  @Roles('manager')
  @ApiOperation({
    summary: 'Consultar indicadores operacionais',
    description: 'Retorna KPIs, distribuição por status e evolução semanal do recorte solicitado.',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Indicadores recuperados com sucesso.', type: ReportIndicatorsResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Filtros de período ou status inválidos.' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Token de autenticação não informado ou inválido.' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Usuário autenticado não possui perfil de gestor.' })
  async indicators(
    @Query() query: ReportQueryDto,
  ): Promise<ReportIndicatorsResponseDto> {
    const filters = this.createFilters(query);
    const readModel = await this.reportService.getIndicators(filters);
    return this.reportMapper.toIndicatorsDto(readModel);
  }

  @Post('reports/preview')
  @Roles('manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pré-visualizar um relatório operacional',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Prévia gerada com sucesso.', type: ReportPreviewResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Filtros de período ou status inválidos.' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Token de autenticação não informado ou inválido.' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Usuário autenticado não possui perfil de gestor.' })
  async preview(
    @Body() dto: ReportQueryDto,
  ): Promise<ReportPreviewResponseDto> {
    const readModel = await this.reportService.getPreview(this.createFilters(dto));
    return this.reportMapper.toPreviewDto(readModel);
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
    @Body() dto: ExportReportDto,
  ): Promise<StreamableFile> {
    const file = await this.reportService.generateExport(
      this.createFilters(dto),
      dto.format,
    );
    return new StreamableFile(file.content, {
      type: file.contentType,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  private createFilters(dto: ReportQueryDto): ReportFilters {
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
      region: dto.region,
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
