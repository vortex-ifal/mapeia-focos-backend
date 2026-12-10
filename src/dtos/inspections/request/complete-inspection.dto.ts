import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { InspectionResult } from '../../../entities';

export class CompleteInspectionDto {
  @ApiProperty({
    description: 'Condição encontrada no local durante a vistoria',
    example: 'Foco com água parada e larvas',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'A condição encontrada é obrigatória.' })
  @IsString({ message: 'A condição encontrada deve ser um texto válido.' })
  @MaxLength(100, {
    message: 'A condição encontrada deve ter no máximo 100 caracteres.',
  })
  condition: string;

  @ApiProperty({
    description: 'Descrição das ações realizadas pelo agente em campo',
    example: 'Eliminação mecânica dos criadouros e limpeza do quintal',
  })
  @IsNotEmpty({ message: 'As ações realizadas são obrigatórias.' })
  @IsString({ message: 'As ações realizadas devem ser um texto válido.' })
  actionsTaken: string;

  @ApiPropertyOptional({
    description: 'Observações adicionais relevantes sobre a vistoria',
    example: 'Morador orientado sobre vedação de reservatórios',
  })
  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto válido.' })
  notes?: string;

  @ApiProperty({
    description: 'Desfecho final obtido na tentativa de vistoria',
    enum: InspectionResult,
    example: InspectionResult.FOCUS_ELIMINATED,
  })
  @IsNotEmpty({ message: 'O desfecho da vistoria é obrigatório.' })
  @IsEnum(InspectionResult, {
    message: `O desfecho da vistoria deve ser um dos valores válidos: ${Object.values(InspectionResult).join(', ')}`,
  })
  result: InspectionResult;

  @ApiProperty({
    description:
      'Identificador único (UUID) gerado no dispositivo do agente para garantir idempotência em reenvios offline',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsNotEmpty({
    message: 'O identificador da requisição (clientRequestId) é obrigatório.',
  })
  @IsUUID('all', {
    message:
      'O identificador da requisição (clientRequestId) deve ser um UUID válido.',
  })
  clientRequestId: string;

  @ApiProperty({
    description:
      'Data e hora reais da realização da vistoria em campo no formato ISO 8601 com fuso horário (ex.: UTC com Z ou offset ±HH:MM)',
    example: '2026-12-10T13:30:00.000Z',
  })
  @IsNotEmpty({
    message: 'A data e hora da vistoria (performedAt) são obrigatórias.',
  })
  @IsISO8601(
    { strict: true, strictSeparator: true },
    {
      message:
        'A data e hora da vistoria (performedAt) devem estar em formato ISO 8601 válido.',
    },
  )
  @Matches(/T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/, {
    message:
      'A data e hora da vistoria (performedAt) devem incluir horário e fuso horário (ex.: 2026-12-10T13:30:00.000Z).',
  })
  performedAt: string;
}
