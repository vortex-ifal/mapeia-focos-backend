import type { TeamMemberTerritoryReadModel } from './team-member.read-model';

export interface AgentWorkloadReadModel {
  id: string;
  name: string;
  territory: TeamMemberTerritoryReadModel | null;
  activeTasksCount: number;
}
