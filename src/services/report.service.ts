import { Injectable } from '@nestjs/common';
import {
  ReportFileFormat,
  type OperationalIndicatorsReadModel,
  type OperationalReportReadModel,
  type ReportFileReadModel,
  type ReportFilters,
  type ReportPreviewReadModel,
} from '../entities';
import { ReportGeneratorService } from '../infra';
import { OccurrenceService } from './occurrence.service';

@Injectable()
export class ReportService {
  constructor(
    private readonly occurrenceService: OccurrenceService,
    private readonly reportGenerator: ReportGeneratorService,
  ) {}

  getIndicators(
    filters: ReportFilters,
  ): Promise<OperationalIndicatorsReadModel> {
    return this.occurrenceService.getOperationalIndicators(filters);
  }

  getPreview(filters: ReportFilters): Promise<ReportPreviewReadModel> {
    return this.occurrenceService.getReportPreview(filters);
  }

  async generateExport(
    filters: ReportFilters,
    format: ReportFileFormat,
  ): Promise<ReportFileReadModel> {
    const report: OperationalReportReadModel =
      await this.occurrenceService.getOperationalReport(filters);

    if (format === ReportFileFormat.CSV) {
      return {
        content: this.reportGenerator.generateCsv(report),
        contentType: 'text/csv; charset=utf-8',
        filename: 'relatorio-mapeia-focos.csv',
      };
    }

    return {
      content: await this.reportGenerator.generatePdf(report),
      contentType: 'application/pdf',
      filename: 'relatorio-mapeia-focos.pdf',
    };
  }
}
