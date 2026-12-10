import { Injectable } from '@nestjs/common';
import { TerritoryResponseDto } from '../dtos';
import { TerritoryBuilder, TerritoryEntity } from '../entities';
import { TerritorySelect } from '../infra';

@Injectable()
export class TerritoryMapper {
  toDomainFromPersistence(row: TerritorySelect): TerritoryEntity {
    return TerritoryBuilder.create()
      .withId(row.id)
      .withName(row.name)
      .build();
  }

  toDto(entity: TerritoryEntity): TerritoryResponseDto {
    return {
      id: entity.id ?? '',
      name: entity.name ?? '',
    };
  }
}
