import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString } from 'class-validator';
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
}
