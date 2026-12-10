import { Module } from '@nestjs/common';
import { RoleMapper, TerritoryMapper, UserMapper } from '../mappers';
import {
  RolesRepository,
  TerritoriesRepository,
  UsersRepository,
} from '../repositories';
import { UserService } from '../services';
import { CryptoModule } from './crypto.module';

@Module({
  imports: [CryptoModule],
  providers: [
    UserService,
    UsersRepository,
    RolesRepository,
    TerritoriesRepository,
    UserMapper,
    RoleMapper,
    TerritoryMapper,
  ],
  exports: [
    UserService,
    UsersRepository,
    RolesRepository,
    TerritoriesRepository,
    UserMapper,
    RoleMapper,
    TerritoryMapper,
  ],
})
export class UsersCoreModule {}
