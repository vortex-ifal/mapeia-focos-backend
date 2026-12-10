export interface TeamMemberTerritoryReadModel {
  id: string;
  name: string;
}

export interface TeamMemberReadModel {
  id: string;
  name: string;
  email: string;
  role: string;
  territory: TeamMemberTerritoryReadModel | null;
  isActive: boolean;
  activeTasksCount: number;
}
