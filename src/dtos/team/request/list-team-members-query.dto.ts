import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListTeamMembersQueryDto {
  @ApiPropertyOptional({
    description: 'Número da página (base 1)',
    default: 1,
    minimum: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro' })
  @Min(1, { message: 'A página deve ser no mínimo 1' })
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Quantidade de registros por página',
    default: 10,
    minimum: 1,
    maximum: 100,
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O tamanho da página deve ser um número inteiro' })
  @Min(1, { message: 'O tamanho da página deve ser no mínimo 1' })
  @Max(100, { message: 'O tamanho da página deve ser no máximo 100' })
  pageSize: number = 10;

  @ApiPropertyOptional({
    description: 'Filtrar profissionais por nome ou e-mail (busca parcial)',
    example: 'Maria',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'O termo de busca deve ser um texto válido' })
  @MaxLength(100, {
    message: 'O termo de busca deve ter no máximo 100 caracteres',
  })
  search?: string;
}
