export interface TeamMemberReadModel {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  activeTasksCount: number;
}
