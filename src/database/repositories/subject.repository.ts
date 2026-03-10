import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { In } from 'typeorm';
import { SubjectEntity } from '../entities/subject.entity';
import { AbstractRepository } from './abstract.repository';

export type FindBySupplyRangeOptions = {
  order?: 'ASC' | 'DESC';
  take?: number;
  skip?: number;
};

export type SubjectUpsertPayload = {
  address: string;
  volumeBnb?: string;
  totalHolder?: number;
  supply?: number;
  lastTradePrice?: string;
  currentPrice?: string;
  latestTradeHash?: string | null;
};

export type SubjectIncrementalUpdatePayload = {
  address: string;
  supply: number;
  lastTradePrice: string;
  currentPrice: string;
  latestTradeHash: string;
  latestTradeAt: Date;
};

@Injectable()
export class SubjectRepository extends AbstractRepository<SubjectEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(SubjectEntity, dataSource);
  }

  findOneByAddress(address: string): Promise<SubjectEntity | null> {
    return this.findOne({ where: { address } });
  }

  findByAddresses(addresses: string[]): Promise<SubjectEntity[]> {
    if (addresses.length === 0) return Promise.resolve([]);
    return this.find({ where: { address: In(addresses) } });
  }

  findBySupplyRange(
    minSupply: number,
    maxSupply: number,
    options: FindBySupplyRangeOptions = {},
  ): Promise<[SubjectEntity[], number]> {
    const { order = 'ASC', take, skip } = options;
    const qb = this.createQueryBuilder('subject')
      .where('subject.supply >= :minSupply', { minSupply })
      .andWhere('subject.supply <= :maxSupply', { maxSupply })
      .orderBy('subject.supply', order);
    if (skip != null && skip > 0) {
      qb.skip(skip);
    }
    if (take != null && take > 0) {
      qb.take(take);
    }
    return qb.getManyAndCount();
  }

  async upsertByAddress(address: string, payload: SubjectUpsertPayload): Promise<void> {
    const normalized = {
      address: payload.address,
      volumeBnb: payload.volumeBnb ?? '0',
      totalHolder: payload.totalHolder ?? 0,
      supply: payload.supply ?? 0,
      lastTradePrice: payload.lastTradePrice ?? '0',
      currentPrice: payload.currentPrice ?? '0',
      latestTradeHash: payload.latestTradeHash ?? null,
    };
    await this.createQueryBuilder()
      .insert()
      .into(SubjectEntity)
      .values(normalized)
      .orUpdate(
        [
          'volume_bnb',
          'total_holder',
          'supply',
          'last_trade_price',
          'current_price',
          'latest_trade_hash',
          'updated_at',
        ],
        ['address'],
      )
      .execute();
  }

  async incrementalUpdate(payload: SubjectIncrementalUpdatePayload): Promise<void> {
    const volumes = await this.dataSource.query<{ address: string; volume_bnb: string }[]>(
      `SELECT subject AS address, COALESCE(SUM(bnb_amount), 0)::text AS volume_bnb FROM trades WHERE subject = $1 GROUP BY subject`,
      [payload.address],
    );
    const volumeBnb = volumes[0]?.volume_bnb ?? '0';
    await this.dataSource.query(
      `INSERT INTO subjects (address, volume_bnb, supply, last_trade_price, current_price, latest_trade_hash, latest_trade_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (address) DO UPDATE SET
         volume_bnb = EXCLUDED.volume_bnb,
         supply = EXCLUDED.supply,
         last_trade_price = EXCLUDED.last_trade_price,
         current_price = EXCLUDED.current_price,
         latest_trade_hash = EXCLUDED.latest_trade_hash,
         latest_trade_at = EXCLUDED.latest_trade_at,
         total_holder = (SELECT COUNT(DISTINCT trader) FROM share_holders WHERE subject = subjects.address AND balance > 0),
         updated_at = NOW()`,
      [
        payload.address,
        volumeBnb,
        payload.supply,
        payload.lastTradePrice,
        payload.currentPrice,
        payload.latestTradeHash,
        payload.latestTradeAt,
      ],
    );
  }

  async batchIncrementalUpdate(payloads: SubjectIncrementalUpdatePayload[]): Promise<void> {
    if (!payloads.length) return;

    const paramsPerRow = 6;

    const values = payloads
      .map((_, i) => {
        const start = i * paramsPerRow + 1;
        return `($${start}, $${start + 1}, $${start + 2}, $${start + 3}, $${start + 4}, $${start + 5})`;
      })
      .join(', ');

    const params = payloads.flatMap((p) => [
      p.address,
      p.supply,
      p.lastTradePrice,
      p.currentPrice,
      p.latestTradeHash,
      p.latestTradeAt,
    ]);

    await this.dataSource.query(
      `
      WITH input(address, supply, last_trade_price, current_price, latest_trade_hash, latest_trade_at) AS (
        VALUES ${values}
      ),
      volume_map AS (
        SELECT subject, SUM(bnb_amount) volume
        FROM trades
        WHERE subject IN (SELECT address FROM input)
        GROUP BY subject
      ),
      holder_map AS (
        SELECT subject, COUNT(DISTINCT trader) holders
        FROM share_holders
        WHERE balance > 0
          AND subject IN (SELECT address FROM input)
        GROUP BY subject
      )
  
      INSERT INTO subjects (
        address,
        volume_bnb,
        supply,
        last_trade_price,
        current_price,
        latest_trade_hash,
        latest_trade_at,
        total_holder
      )
      SELECT
        i.address,
        COALESCE(v.volume, 0),
        i.supply::int,
        i.last_trade_price::decimal(64,18),
        i.current_price::decimal(64,18),
        i.latest_trade_hash,
        i.latest_trade_at::timestamp,
        COALESCE(h.holders, 0)
      FROM input i
      LEFT JOIN volume_map v ON v.subject = i.address
      LEFT JOIN holder_map h ON h.subject = i.address
  
      ON CONFLICT (address) DO UPDATE SET
        volume_bnb = EXCLUDED.volume_bnb,
        supply = EXCLUDED.supply,
        last_trade_price = EXCLUDED.last_trade_price,
        current_price = EXCLUDED.current_price,
        latest_trade_hash = EXCLUDED.latest_trade_hash,
        latest_trade_at = EXCLUDED.latest_trade_at,
        total_holder = EXCLUDED.total_holder,
        updated_at = NOW();
      `,
      params,
    );
  }
}
