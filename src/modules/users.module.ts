import { Module } from '@nestjs/common';
import { UsersController } from '../controllers';
import { OccurrencesModule } from './occurrences.module';
import { UsersCoreModule } from './users-core.module';

@Module({
  imports: [UsersCoreModule, OccurrencesModule],
  controllers: [UsersController],
  exports: [UsersCoreModule],
})
export class UsersModule {}
