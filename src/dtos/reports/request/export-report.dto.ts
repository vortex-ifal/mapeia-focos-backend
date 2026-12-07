import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ReportQueryDto } from './report-query.dto';

export enum ReportFormat {
  PDF = 'pdf',
  CSV = 'csv',
}

export class ExportReportDto extends ReportQueryDto {
  @ApiProperty({
    description: 'Formato do arquivo de exportação',
    enum: ReportFormat,
    example: ReportFormat.CSV,
  })
  @IsEnum(ReportFormat, {
    message: 'O formato deve ser pdf ou csv',
  })
  format!: ReportFormat;
}
