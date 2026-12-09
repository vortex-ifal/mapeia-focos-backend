import type { OccurrenceStatusKey } from '../../occurrence-status';

export interface ReportFilters {
  startDate?: Date;
  endDate?: Date;
  statusKey?: OccurrenceStatusKey;
  region?: string;
}

export interface ResolvedReportFilters extends ReportFilters {
  startDate: Date;
  endDate: Date;
}
