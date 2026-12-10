import { ApiProperty } from '@nestjs/swagger';
import { TeamMemberAssignmentResponseDto } from './team-member-assignment-response.dto';
import { TerritoryResponseDto } from './territory-response.dto';

export class TeamMemberDetailResponseDto {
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
    description: 'Data de criação do cadastro do profissional',
    example: '2026-10-15T10:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Data da última atualização do cadastro do profissional',
    example: '2026-11-20T16:45:00.000Z',
  })
  updatedAt: Date;

  @ApiProperty({
    description: 'Lista de atribuições atuais em andamento do profissional',
    type: [TeamMemberAssignmentResponseDto],
  })
  assignments: TeamMemberAssignmentResponseDto[];
}
