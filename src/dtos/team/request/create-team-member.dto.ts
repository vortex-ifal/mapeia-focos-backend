import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { CreateUserDto } from '../../users';

const TEAM_MEMBER_ROLES = ['agent', 'manager'] as const;

export class CreateTeamMemberDto extends CreateUserDto {
  @ApiProperty({
    description: 'Perfil de acesso do profissional na equipe',
    example: 'agent',
    enum: TEAM_MEMBER_ROLES,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'O perfil de acesso deve ser uma string' })
  @IsNotEmpty({ message: 'O perfil de acesso é obrigatório' })
  @IsIn(TEAM_MEMBER_ROLES, {
    message: "O perfil de acesso deve ser 'agent' ou 'manager'",
  })
  role: 'agent' | 'manager';

  @ApiPropertyOptional({
    description:
      'Identificador (UUID) do território de atuação (obrigatório para agentes; não aplicável a gestores)',
    example: '01a1427d-cf34-7f7d-9662-87d1921be41a',
  })
  @ValidateIf(
    (dto: CreateTeamMemberDto) =>
      dto.role === 'agent' || dto.territoryId !== undefined,
  )
  @IsNotEmpty({
    message: 'O território de atuação é obrigatório para agentes',
  })
  @IsUUID(undefined, {
    message: 'O identificador do território deve ser um UUID válido',
  })
  territoryId?: string;
}
