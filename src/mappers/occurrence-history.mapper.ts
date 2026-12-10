import { Injectable } from '@nestjs/common';
import { OccurrenceHistoryEntity } from '../entities';
import { OccurrenceHistoryInsert } from '../infra';

@Injectable()
export class OccurrenceHistoryMapper {
  toPersistence(entity: OccurrenceHistoryEntity): OccurrenceHistoryInsert {
    return {
      id: entity.id,
      occurrenceId: entity.occurrenceId,
      eventId: entity.eventId,
      userId: entity.userId,
    };
  }
}
