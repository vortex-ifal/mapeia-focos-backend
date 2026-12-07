import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, Matches } from 'class-validator';
import { OccurrenceStatusKey } from '../../../entities';

export class ReportQueryDto {
  @ApiPropertyOptional({
    description: 'Data inicial do recorte no formato YYYY-MM-DD',
    example: '2026-12-01',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'A data inicial deve estar no formato YYYY-MM-DD',
  })
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Data final do recorte no formato YYYY-MM-DD',
    example: '2026-12-07',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'A data final deve estar no formato YYYY-MM-DD',
  })
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Chave do status atual da ocorrência',
    enum: OccurrenceStatusKey,
  })
  @IsOptional()
  @IsEnum(OccurrenceStatusKey, {
    message: 'A chave de status informada é inválida',
  })
  status?: OccurrenceStatusKey;
}
