import type { OccurrencePriority } from '../../occurrence';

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
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  assignments: TeamMemberAssignmentReadModel[];
}
