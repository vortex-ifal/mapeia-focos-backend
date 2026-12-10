import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

const TEAM_MEMBER_ROLES = ['agent', 'manager'] as const;

export class UpdateTeamMemberDto {
  @ApiPropertyOptional({
    description: 'Nome completo do profissional',
    example: 'Maria da Silva',
    minLength: 3,
    maxLength: 255,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O nome deve ser uma string' })
  @IsNotEmpty({ message: 'O nome não pode estar vazio' })
  @MinLength(3, { message: 'O nome deve conter no mínimo 3 caracteres' })
  @MaxLength(255, { message: 'O nome deve conter no máximo 255 caracteres' })
  name?: string;

  @ApiPropertyOptional({
    description: 'E-mail institucional do profissional',
    example: 'maria.silva@exemplo.com',
    maxLength: 255,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'O e-mail informado é inválido' })
  @IsNotEmpty({ message: 'O e-mail não pode estar vazio' })
  @MaxLength(255, { message: 'O e-mail deve conter no máximo 255 caracteres' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Nova senha do profissional (entre 6 e 72 caracteres)',
    example: 'NovaSenha@123',
    minLength: 6,
    maxLength: 72,
  })
  @IsOptional()
  @IsString({ message: 'A senha deve ser uma string' })
  @IsNotEmpty({ message: 'A senha não pode estar vazia' })
  @MinLength(6, { message: 'A senha deve conter no mínimo 6 caracteres' })
  @MaxLength(72, { message: 'A senha deve conter no máximo 72 caracteres' })
  password?: string;

  @ApiPropertyOptional({
    description: 'Perfil de acesso do profissional na equipe',
    example: 'agent',
    enum: TEAM_MEMBER_ROLES,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'O perfil de acesso deve ser uma string' })
  @IsNotEmpty({ message: 'O perfil de acesso não pode estar vazio' })
  @IsIn(TEAM_MEMBER_ROLES, {
    message: "O perfil de acesso deve ser 'agent' ou 'manager'",
  })
  role?: 'agent' | 'manager';

  @ApiPropertyOptional({
    description:
      'Identificador (UUID) do território de atuação (aplicável apenas a agentes)',
    example: '01a1427d-cf34-7f7d-9662-87d1921be41a',
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'O identificador do território deve ser um UUID válido',
  })
  territoryId?: string;
}
