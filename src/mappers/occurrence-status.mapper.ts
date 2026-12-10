import { Injectable } from '@nestjs/common';
import { OccurrenceStatusBuilder, OccurrenceStatusEntity } from '../entities';
import { OccurrenceStatusSelect } from '../infra';

@Injectable()
export class OccurrenceStatusMapper {
  toDomainFromPersistence(row: OccurrenceStatusSelect): OccurrenceStatusEntity {
    return OccurrenceStatusBuilder.create()
      .withId(row.id)
      .withName(row.name)
      .withKey(row.key)
      .build();
  }
}
