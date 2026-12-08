import { Injectable } from '@nestjs/common';
import type {
  OperationalIndicatorsReadModel,
  OperationalReportReadModel,
  ReportPreviewReadModel,
} from '../entities';
import {
  ReportIndicatorsResponseDto,
  ReportPreviewResponseDto,
  ReportResponseDto,
} from '../dtos';

@Injectable()
export class ReportMapper {
  toIndicatorsDto(
    readModel: OperationalIndicatorsReadModel,
  ): ReportIndicatorsResponseDto {
    return {
      kpis: {
        totalOccurrences: readModel.kpis.totalOccurrences,
        resolutionRate: readModel.kpis.resolutionRate,
        averageAttendanceHours: readModel.kpis.averageAttendanceHours,
        averageResolutionHours: readModel.kpis.averageResolutionHours,
      },
      statusDistribution: readModel.statusDistribution.map((item) => ({
        key: item.key,
        name: item.name,
        count: item.count,
      })),
      weeklyEvolution: readModel.weeklyEvolution.map((item) => ({
        key: item.key,
        label: item.label,
        count: item.count,
      })),
      regionalDistribution: [],
    };
  }

  toPreviewDto(
    readModel: ReportPreviewReadModel,
  ): ReportPreviewResponseDto {
    return {
      kpis: {
        totalOccurrences: readModel.kpis.totalOccurrences,
        resolutionRate: readModel.kpis.resolutionRate,
        averageAttendanceHours: readModel.kpis.averageAttendanceHours,
        averageResolutionHours: readModel.kpis.averageResolutionHours,
      },
      statusDistribution: readModel.statusDistribution.map((item) => ({
        key: item.key,
        name: item.name,
        count: item.count,
      })),
    };
  }

  toDto(readModel: OperationalReportReadModel): ReportResponseDto {
    return {
      kpis: {
        totalOccurrences: readModel.kpis.totalOccurrences,
        resolutionRate: readModel.kpis.resolutionRate,
        averageAttendanceHours: readModel.kpis.averageAttendanceHours,
        averageResolutionHours: readModel.kpis.averageResolutionHours,
      },
      statusDistribution: readModel.statusDistribution.map((item) => ({
        key: item.key,
        name: item.name,
        count: item.count,
      })),
      weeklyEvolution: readModel.weeklyEvolution.map((item) => ({
        key: item.key,
        label: item.label,
        count: item.count,
      })),
      regionalDistribution: [],
      records: readModel.records.map((item) => ({
        protocol: item.protocol,
        statusKey: item.statusKey,
        statusName: item.statusName,
        priority: item.priority,
        createdAt: item.createdAt,
        resolvedAt: item.resolvedAt,
      })),
    };
  }
}
