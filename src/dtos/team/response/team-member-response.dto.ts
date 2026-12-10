import { ApiProperty } from '@nestjs/swagger';
import { TerritoryResponseDto } from './territory-response.dto';

export class TeamMemberResponseDto {
  @ApiProperty({
    description: 'Identificador único do profissional',
    example: '01a1427d-cf34-7f7d-9662-87d1921be41a',
  })
  id: string;

  @ApiProperty({
    description: 'Nome completo do profissional',
    example: 'Maria Silva',
  })
  name: string;

  @ApiProperty({
    description: 'E-mail institucional do profissional',
    example: 'maria.silva@mapeiafocos.gov.br',
  })
  email: string;

  @ApiProperty({
    description: 'Perfil de acesso do profissional na equipe',
    example: 'agent',
  })
  role: string;

  @ApiProperty({
    description:
      'Território de atuação do profissional (preenchido apenas para agentes)',
    type: TerritoryResponseDto,
    nullable: true,
  })
  territory: TerritoryResponseDto | null;

  @ApiProperty({
    description: 'Indica se a conta do profissional está ativa',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Quantidade de tarefas ativas atribuídas ao profissional',
    example: 3,
  })
  activeTasksCount: number;
}
