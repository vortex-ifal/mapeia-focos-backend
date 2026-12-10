import { RoleEntity } from '../role';
import { TerritoryEntity } from '../territory';

export interface UserProps {
  id?: string;
  name: string;
  email: string;
  password: string;
  cpf: string;
  role?: RoleEntity;
  territory?: TerritoryEntity | null;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
