import { Global, Module } from '@nestjs/common';
import { DRIZZLE_PROVIDER, databaseProvider } from '../infra';

@Global()
@Module({
  providers: [databaseProvider],
  exports: [DRIZZLE_PROVIDER],
})
export class DatabaseModule {}
