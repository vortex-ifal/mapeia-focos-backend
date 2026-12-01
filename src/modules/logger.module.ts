import { Global, Module } from '@nestjs/common';
import { AppLogger } from '../infra';

@Global()
@Module({
  providers: [AppLogger],
  exports: [AppLogger],
})
export class LoggerModule {}
