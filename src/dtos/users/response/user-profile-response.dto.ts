import { ApiProperty } from '@nestjs/swagger';

export class UserProfileResponseDto {
  @ApiProperty({
    description: 'Identificador único do usuário (UUID)',
    example: '01a1427d-cf30-7abd-8766-892c2952f620',
  })
  id: string;

  @ApiProperty({
    description: 'Nome de exibição do usuário',
    example: 'Cidadão Padrão',
  })
  name: string;

  @ApiProperty({
    description: 'E-mail cadastrado do usuário',
    example: 'cidadao@email.com',
  })
  email: string;
}
