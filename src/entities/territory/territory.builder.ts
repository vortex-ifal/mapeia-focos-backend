import { TerritoryEntity } from './territory.entity';
import { TerritoryProps } from './territory.props';

export class TerritoryBuilder {
  private props: TerritoryProps = {};

  static create(): TerritoryBuilder {
    return new TerritoryBuilder();
  }

  withId(id: string): this {
    this.props.id = id;
    return this;
  }

  withName(name: string): this {
    this.props.name = name;
    return this;
  }

  build(): TerritoryEntity {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Territory name is required to build a TerritoryEntity');
    }

    return new TerritoryEntity(this.props);
  }

  buildReference(): TerritoryEntity {
    if (!this.props.id || this.props.id.trim().length === 0) {
      throw new Error('Territory id is required to build a TerritoryEntity reference');
    }

    return new TerritoryEntity(this.props);
  }
}
