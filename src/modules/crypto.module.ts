import { Module } from '@nestjs/common';
import { CryptoService } from '../infra';

@Module({
  providers: [CryptoService],
  exports: [CryptoService],
})
export class CryptoModule {}
