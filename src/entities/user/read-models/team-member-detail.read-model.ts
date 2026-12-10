import type { OccurrencePriority } from '../../occurrence';
import type { TeamMemberTerritoryReadModel } from './team-member.read-model';

export interface TeamMemberAssignmentReadModel {
  occurrenceId: string;
  protocol: string;
  address: string;
  priority: OccurrencePriority | null;
  statusKey: string;
  statusName: string;
  assignedAt: Date;
  notes: string | null;
}

export interface TeamMemberDetailReadModel {
  id: string;
  name: string;
  email: string;
  role: string;
  territory: TeamMemberTerritoryReadModel | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  assignments: TeamMemberAssignmentReadModel[];
}
