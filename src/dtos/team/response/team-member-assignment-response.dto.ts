import { ApiProperty } from '@nestjs/swagger';
import type { OccurrencePriority } from '../../../entities';

export class TeamMemberAssignmentResponseDto {
  @ApiProperty({
    description: 'Identificador único da ocorrência atribuída (UUID)',
    example: '3c2423c7-d51f-486b-9fc3-7c0ea3c7b683',
  })
  occurrenceId: string;

  @ApiProperty({
    description: 'Código de protocolo alfanumérico da ocorrência',
    example: 'lon91',
  })
  protocol: string;

  @ApiProperty({
    description: 'Endereço descritivo da ocorrência',
    example: 'Rua Deputado Nezinho, Senador Arnon de Melo, Arapiraca',
  })
  address: string;

  @ApiProperty({
    description: 'Prioridade da ocorrência (low, medium ou high)',
    nullable: true,
    example: 'high',
  })
  priority: OccurrencePriority | null;

  @ApiProperty({
    description: 'Chave técnica do status atual da ocorrência',
    example: 'forwarded_for_inspection',
  })
  statusKey: string;

  @ApiProperty({
    description: 'Nome legível do status atual da ocorrência',
    example: 'Encaminhada para vistoria',
  })
  statusName: string;

  @ApiProperty({
    description: 'Data e hora da atribuição da ocorrência ao profissional',
    example: '2026-12-01T14:30:00.000Z',
  })
  assignedAt: Date;

  @ApiProperty({
    description: 'Observações registradas pelo gestor no momento da atribuição',
    nullable: true,
    example: 'Priorizar vistoria no período da manhã.',
  })
  notes: string | null;
}
