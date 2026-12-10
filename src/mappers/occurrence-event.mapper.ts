import { Injectable } from '@nestjs/common';
import {
  OccurrenceEventBuilder,
  OccurrenceEventEntity,
  OccurrenceEventKey,
} from '../entities';
import { OccurrenceEventSelect } from '../infra';

@Injectable()
export class OccurrenceEventMapper {
  toDomainFromPersistence(row: OccurrenceEventSelect): OccurrenceEventEntity {
    return OccurrenceEventBuilder.create()
      .withId(row.id)
      .withKey(row.key as OccurrenceEventKey)
      .withDescription(row.description)
      .build();
  }
}
