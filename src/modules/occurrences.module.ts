import { Module } from '@nestjs/common';
import {
  AgentController,
  OccurrencesController,
  ReportsController,
} from '../controllers';
import {
  AgentDashboardMapper,
  ReportMapper,
  AssignmentMapper,
  InspectionMapper,
  MediaMapper,
  OccurrenceEventMapper,
  OccurrenceHistoryMapper,
  OccurrenceMapper,
  OccurrenceStatusMapper,
} from '../mappers';
import {
  AssignmentsRepository,
  InspectionsRepository,
  MediaRepository,
  OccurrenceEventsRepository,
  OccurrencesRepository,
  OccurrenceStatusesRepository,
} from '../repositories';
import {
  InspectionService,
  MediaService,
  OccurrenceService,
  ReportService,
} from '../services';
import { ReportGeneratorService } from '../infra';
import { UsersCoreModule } from './users-core.module';

@Module({
  imports: [UsersCoreModule],
  controllers: [OccurrencesController, AgentController, ReportsController],
  providers: [
    OccurrenceService,
    InspectionService,
    OccurrencesRepository,
    InspectionsRepository,
    OccurrenceStatusesRepository,
    OccurrenceEventsRepository,
    AssignmentsRepository,
    OccurrenceMapper,
    InspectionMapper,
    OccurrenceStatusMapper,
    OccurrenceEventMapper,
    OccurrenceHistoryMapper,
    MediaMapper,
    MediaService,
    MediaRepository,
    AssignmentMapper,
    AgentDashboardMapper,
    ReportMapper,
    ReportGeneratorService,
    ReportService,
  ],
  exports: [
    OccurrenceService,
    OccurrenceMapper,
    InspectionService,
    OccurrencesRepository,
    InspectionsRepository,
    OccurrenceStatusesRepository,
    OccurrenceEventsRepository,
    MediaService,
    MediaRepository,
  ],
})
export class OccurrencesModule {}
