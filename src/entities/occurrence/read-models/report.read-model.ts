export interface ReportKpisReadModel {
  totalOccurrences: number;
  resolutionRate: number;
  averageAttendanceHours: number | null;
  averageResolutionHours: number | null;
}

export interface ReportStatusDistributionReadModel {
  key: string;
  name: string;
  count: number;
}

export interface ReportWeeklyEvolutionReadModel {
  key: string;
  label: string;
  count: number;
}

export interface ReportRecordReadModel {
  protocol: string;
  statusKey: string;
  statusName: string;
  priority: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface OperationalIndicatorsReadModel {
  kpis: ReportKpisReadModel;
  statusDistribution: ReportStatusDistributionReadModel[];
  weeklyEvolution: ReportWeeklyEvolutionReadModel[];
  regionalDistribution: never[];
}

export interface ReportPreviewReadModel {
  kpis: ReportKpisReadModel;
  statusDistribution: ReportStatusDistributionReadModel[];
}

export interface OperationalReportReadModel
  extends OperationalIndicatorsReadModel {
  records: ReportRecordReadModel[];
}
