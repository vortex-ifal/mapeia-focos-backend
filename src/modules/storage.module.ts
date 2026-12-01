import { Global, Module } from '@nestjs/common';
import { STORAGE_PROVIDER, storageProvider } from '../infra';

@Global()
@Module({
  providers: [storageProvider],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
