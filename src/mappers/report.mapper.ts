import { Injectable } from '@nestjs/common';
import type {
  OperationalIndicatorsReadModel,
  ReportPreviewReadModel,
} from '../entities';
import {
  ReportIndicatorsResponseDto,
  ReportPreviewResponseDto,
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
      regionalDistribution: readModel.regionalDistribution.map((item) => ({
        key: item.key,
        name: item.name,
        count: item.count,
      })),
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
}
