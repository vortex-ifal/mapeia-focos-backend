import { ApiProperty } from '@nestjs/swagger';

export class ReportKpisResponseDto {
  @ApiProperty({ description: 'Total de ocorrências válidas no recorte', example: 42 })
  totalOccurrences!: number;
  @ApiProperty({ description: 'Taxa de resolução em porcentagem', example: 31.5 })
  resolutionRate!: number;
  @ApiProperty({ description: 'Tempo médio até a primeira atribuição em horas', nullable: true, example: 18.4 })
  averageAttendanceHours!: number | null;
  @ApiProperty({ description: 'Tempo médio até resolução em horas', nullable: true, example: 72.3 })
  averageResolutionHours!: number | null;
}

export class ReportStatusDistributionDto {
  @ApiProperty({ description: 'Chave do status', example: 'registered' })
  key!: string;
  @ApiProperty({ description: 'Nome do status', example: 'Registrada' })
  name!: string;
  @ApiProperty({ description: 'Quantidade de ocorrências', example: 12 })
  count!: number;
}

export class ReportWeeklyEvolutionDto {
  @ApiProperty({ description: 'Identificador da semana', example: 'S6' })
  key!: string;
  @ApiProperty({ description: 'Rótulo da semana', example: '2026-12-01 a 2026-12-07' })
  label!: string;
  @ApiProperty({ description: 'Quantidade criada na semana', example: 8 })
  count!: number;
}

export class ReportRecordDto {
  @ApiProperty({ description: 'Protocolo da ocorrência', example: 'a1b2c' })
  protocol!: string;
  @ApiProperty({ description: 'Chave do status atual', example: 'resolved' })
  statusKey!: string;
  @ApiProperty({ description: 'Nome do status atual', example: 'Resolvida' })
  statusName!: string;
  @ApiProperty({ description: 'Prioridade', nullable: true, example: 'high' })
  priority!: string | null;
  @ApiProperty({ description: 'Data de criação', example: '2026-12-01T12:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ description: 'Data da resolução', nullable: true, example: '2026-12-03T12:00:00.000Z' })
  resolvedAt!: Date | null;
}

export class ReportRegionalDistributionDto {
  @ApiProperty({ description: 'Identificador territorial', example: 'centro' })
  key!: string;
  @ApiProperty({ description: 'Nome da região', example: 'Centro' })
  name!: string;
  @ApiProperty({ description: 'Quantidade de ocorrências', example: 12 })
  count!: number;
}

export class ReportIndicatorsResponseDto {
  @ApiProperty({ type: ReportKpisResponseDto })
  kpis!: ReportKpisResponseDto;
  @ApiProperty({ type: [ReportStatusDistributionDto] })
  statusDistribution!: ReportStatusDistributionDto[];
  @ApiProperty({ type: [ReportWeeklyEvolutionDto] })
  weeklyEvolution!: ReportWeeklyEvolutionDto[];
  @ApiProperty({
    type: [ReportRegionalDistributionDto],
    description:
      'Distribuição territorial indisponível: não existe região/bairro estruturado no banco',
  })
  regionalDistribution!: ReportRegionalDistributionDto[];
}

export class ReportPreviewResponseDto {
  @ApiProperty({ type: ReportKpisResponseDto })
  kpis!: ReportKpisResponseDto;
  @ApiProperty({ type: [ReportStatusDistributionDto] })
  statusDistribution!: ReportStatusDistributionDto[];
}

export class ReportResponseDto extends ReportIndicatorsResponseDto {
  @ApiProperty({ type: [ReportRecordDto] })
  records!: ReportRecordDto[];
}
