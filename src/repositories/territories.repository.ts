import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { TerritoryEntity } from '../entities';
import {
  DRIZZLE_PROVIDER,
  type DrizzleDB,
  territoriesTable,
} from '../infra';
import { TerritoryMapper } from '../mappers';

@Injectable()
export class TerritoriesRepository {
  constructor(
    @Inject(DRIZZLE_PROVIDER)
    private readonly db: DrizzleDB,
    private readonly mapper: TerritoryMapper,
  ) {}

  async findAll(): Promise<TerritoryEntity[]> {
    const rows = await this.db
      .select()
      .from(territoriesTable)
      .orderBy(asc(territoriesTable.name));

    return rows.map((row) => this.mapper.toDomainFromPersistence(row));
  }

  async findById(id: string): Promise<TerritoryEntity | null> {
    const [row] = await this.db
      .select()
      .from(territoriesTable)
      .where(eq(territoriesTable.id, id))
      .limit(1);

    if (!row) {
      return null;
    }

    return this.mapper.toDomainFromPersistence(row);
  }
}
