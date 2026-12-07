import type { OccurrenceStatusKey } from '../../occurrence-status';

export interface ReportFilters {
  startDate?: Date;
  endDate?: Date;
  statusKey?: OccurrenceStatusKey;
}
