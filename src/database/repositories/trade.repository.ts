import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { In } from 'typeorm';
import { TradeEntity } from '../entities/trade.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class TradeRepository extends AbstractRepository<TradeEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TradeEntity, dataSource);
  }

  async batchUpsertTrades(trades: Partial<TradeEntity>[]): Promise<void> {
    if (trades.length === 0) return;

    await this.createQueryBuilder().insert().into(TradeEntity).values(trades).orIgnore().execute();
  }

  async findManyOrderByBlockTimestampDesc(options: {
    skip: number;
    take: number;
    subject?: string;
    trader?: string;
    walletAddresses?: string[];
  }): Promise<[TradeEntity[], number]> {
    const qb = this.createQueryBuilder('trade')
      .orderBy('trade.block_timestamp', 'DESC')
      .skip(options.skip)
      .take(options.take);

    if (options.subject) {
      qb.andWhere('trade.subject = :subject', {
        subject: options.subject.toLowerCase(),
      });
    }
    if (options.trader) {
      qb.andWhere('trade.trader = :trader', {
        trader: options.trader.toLowerCase(),
      });
    }
    if (options.walletAddresses?.length) {
      const normalized = options.walletAddresses.map((w) => w.toLowerCase());
      qb.andWhere(
        '(trade.subject IN (:...walletAddresses) OR trade.trader IN (:...walletAddresses))',
        { walletAddresses: normalized },
      );
    }

    return qb.getManyAndCount();
  }

  async findManyByTrader(options: {
    skip: number;
    take: number;
    trader: string;
  }): Promise<[TradeEntity[], number]> {
    const qb = this.createQueryBuilder('trade')
      .where('trade.trader = :trader', {
        trader: options.trader.toLowerCase(),
      })
      .orderBy('trade.block_timestamp', 'DESC')
      .skip(options.skip)
      .take(options.take);

    return qb.getManyAndCount();
  }

  async findLatestBySubjects(subjectAddresses: string[]): Promise<Map<string, TradeEntity>> {
    if (subjectAddresses.length === 0) return new Map();
    const normalized = subjectAddresses.map((a) => a.toLowerCase());
    const rows = await this.dataSource.query<{ id: string }[]>(
      `SELECT DISTINCT ON (subject) id FROM trades
       WHERE subject = ANY($1::text[])
       ORDER BY subject, block_timestamp DESC`,
      [normalized],
    );
    if (rows.length === 0) return new Map();
    const ids = rows.map((r) => r.id);
    const entities = await this.find({ where: { id: In(ids) } });
    return new Map(entities.map((e) => [e.subject.toLowerCase(), e]));
  }
}
