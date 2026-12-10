import { ApiProperty } from '@nestjs/swagger';

export class TerritoryResponseDto {
  @ApiProperty({
    description: 'Identificador único do território de atuação',
    example: '01a1427d-cf34-7f7d-9662-87d1921be41a',
  })
  id: string;

  @ApiProperty({
    description: 'Nome do território de atuação (bairro)',
    example: 'CENTRO',
  })
  name: string;
}
