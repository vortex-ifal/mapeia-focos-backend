import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ReportFileFormat } from '../../../entities';
import { ReportQueryDto } from './report-query.dto';

export class ExportReportDto extends ReportQueryDto {
  @ApiProperty({
    description: 'Formato do arquivo de exportação',
    enum: ReportFileFormat,
    example: ReportFileFormat.CSV,
  })
  @IsEnum(ReportFileFormat, {
    message: 'O formato deve ser pdf ou csv',
  })
  format!: ReportFileFormat;
}
