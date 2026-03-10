import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { TraderEntity } from '../entities/trader.entity';
import { AbstractRepository } from './abstract.repository';

export type TraderIncrementalUpdatePayload = {
  address: string;
  latestTradeAt: Date;
};

@Injectable()
export class TraderRepository extends AbstractRepository<TraderEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TraderEntity, dataSource);
  }

  findOneByAddress(address: string): Promise<TraderEntity | null> {
    return this.findOne({ where: { address } });
  }

  findByAddresses(addresses: string[]): Promise<TraderEntity[]> {
    if (addresses.length === 0) return Promise.resolve([]);
    return this.find({ where: { address: In(addresses) } });
  }

  async batchIncrementalUpdate(payloads: TraderIncrementalUpdatePayload[]): Promise<void> {
    if (!payloads.length) return;

    const paramsPerRow = 2; // address + latestTradeAt

    const values = payloads
      .map((_, i) => {
        const start = i * paramsPerRow + 1;
        return `($${start}, $${start + 1})`;
      })
      .join(', ');

    const params = payloads.flatMap((p) => [p.address, p.latestTradeAt]);

    await this.dataSource.query(
      `
      WITH input(address, latest_trade_at) AS (
        VALUES ${values}
      ),
      stats AS (
        SELECT
          trader AS address,
          COALESCE(SUM(bnb_amount), 0) AS volume_bnb,
          COUNT(*) AS total_trades,
          COUNT(DISTINCT subject) AS total_invested_subjects
        FROM trades
        WHERE trader IN (SELECT address FROM input)
        GROUP BY trader
      )
  
      INSERT INTO traders (
        address,
        volume_bnb,
        total_trades,
        latest_trade_at,
        total_invested_subjects
      )
      SELECT
        i.address,
        COALESCE(s.volume_bnb, 0),
        COALESCE(s.total_trades, 0),
        i.latest_trade_at::timestamp,
        COALESCE(s.total_invested_subjects, 0)
      FROM input i
      LEFT JOIN stats s USING (address)
  
      ON CONFLICT (address) DO UPDATE SET
        volume_bnb = EXCLUDED.volume_bnb,
        total_trades = EXCLUDED.total_trades,
        latest_trade_at = EXCLUDED.latest_trade_at,
        total_invested_subjects = EXCLUDED.total_invested_subjects,
        updated_at = NOW();
      `,
      params,
    );
  }
}
