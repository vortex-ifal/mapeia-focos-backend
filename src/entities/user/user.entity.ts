import { RoleEntity } from '../role';
import { TerritoryEntity } from '../territory';
import { UserProps } from './user.props';

export class UserEntity {
  private readonly _id?: string;
  private readonly _name: string;
  private readonly _email: string;
  private _password: string;
  private _cpf: string;
  private _role?: RoleEntity;
  private _territory?: TerritoryEntity | null;
  private readonly _isActive: boolean;
  private readonly _createdAt?: Date;
  private readonly _updatedAt?: Date;

  constructor(props: UserProps) {
    this._id = props.id;
    this._name = props.name;
    this._email = props.email;
    this._password = props.password;
    this._cpf = props.cpf;
    this._role = props.role;
    this._territory = props.territory;
    this._isActive = props.isActive ?? true;
    this._createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
  }

  get id(): string | undefined {
    return this._id;
  }

  get name(): string {
    return this._name;
  }

  get email(): string {
    return this._email;
  }

  get password(): string {
    return this._password;
  }

  set password(password: string) {
    this._password = password;
  }

  get cpf(): string {
    return this._cpf;
  }

  set cpf(cpf: string) {
    this._cpf = cpf;
  }

  get role(): RoleEntity | undefined {
    return this._role;
  }

  set role(role: RoleEntity | undefined) {
    this._role = role;
  }

  get territory(): TerritoryEntity | null | undefined {
    return this._territory;
  }

  set territory(territory: TerritoryEntity | null | undefined) {
    this._territory = territory;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get createdAt(): Date | undefined {
    return this._createdAt;
  }

  get updatedAt(): Date | undefined {
    return this._updatedAt;
  }
}
