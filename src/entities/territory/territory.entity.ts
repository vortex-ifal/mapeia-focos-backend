import { TerritoryProps } from './territory.props';

export class TerritoryEntity {
  private readonly _id?: string;
  private readonly _name?: string;

  constructor(props: TerritoryProps) {
    this._id = props.id;
    this._name = props.name;
  }

  get id(): string | undefined {
    return this._id;
  }

  get name(): string | undefined {
    return this._name;
  }
}
