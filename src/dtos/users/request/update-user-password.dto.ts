import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateUserPasswordDto {
  @ApiProperty({
    description: 'Senha atual do usuário',
    example: 'Test1234!',
  })
  @IsString({ message: 'A senha atual deve ser um texto válido' })
  @IsNotEmpty({ message: 'A senha atual é obrigatória' })
  currentPassword: string;

  @ApiProperty({
    description: 'Nova senha do usuário (entre 8 e 72 caracteres)',
    example: 'NovaSenha@123',
    minLength: 8,
    maxLength: 72,
  })
  @IsString({ message: 'A nova senha deve ser um texto válido' })
  @IsNotEmpty({ message: 'A nova senha é obrigatória' })
  @MinLength(8, { message: 'A nova senha deve conter no mínimo 8 caracteres' })
  @MaxLength(72, { message: 'A nova senha deve conter no máximo 72 caracteres' })
  newPassword: string;
}
