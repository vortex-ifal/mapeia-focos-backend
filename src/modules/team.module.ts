import { Module } from '@nestjs/common';
import { TeamController } from '../controllers';
import { UsersCoreModule } from './users-core.module';

@Module({
  imports: [UsersCoreModule],
  controllers: [TeamController],
})
export class TeamModule {}
