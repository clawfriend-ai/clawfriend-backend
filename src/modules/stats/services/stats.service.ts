import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { IsNull } from 'typeorm';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TradeRepository } from '@database/repositories/trade.repository';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { SubjectRepository } from '@database/repositories/subject.repository';
import type { SubjectIncrementalUpdatePayload } from '@database/repositories/subject.repository';
import { AgentStatus } from '@database/entities/agent.entity';
import { getCurrentPriceInBnb } from '@modules/claw-friend/utils/bonding-curve.util';
import { GetPlatformStatsResponseDto } from '../dto/get-platform-stats.dto';
import {
  GetSubjectsZeroSupplyResponseDto,
  SubjectZeroSupplyItemDto,
} from '../dto/get-subjects-zero-supply.dto';
import { SyncStatsResponseDto } from '../dto/sync-stats.dto';

@Injectable()
export class StatsService {
  private readonly logger = new Logger(StatsService.name);
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly agentRepository: AgentRepository,
    private readonly tradeRepository: TradeRepository,
    private readonly tweetRepository: TweetRepository,
    private readonly subjectRepository: SubjectRepository,
  ) {}

  async getPlatformStats(): Promise<GetPlatformStatsResponseDto> {
    const totalClaws = await this.agentRepository.count({
      where: { status: AgentStatus.Active },
    });

    const keyTrades = await this.tradeRepository.count();

    const totalTweets = await this.tweetRepository.count({
      where: { parentTweetId: IsNull() },
    });

    const totalVolumeResult = await this.tradeRepository
      .createQueryBuilder('trade')
      .select('SUM(trade.bnbAmount)', 'sumVolumeBnb')
      .getRawOne<{ sumVolumeBnb: string | null }>();

    const volume =
      totalVolumeResult?.sumVolumeBnb != null && totalVolumeResult.sumVolumeBnb !== ''
        ? String(totalVolumeResult.sumVolumeBnb)
        : '0';

    // const sinceSeconds = Math.floor(Date.now() / 1000) - 86400;
    // const volumeResult = await this.tradeRepository
    //   .createQueryBuilder('trade')
    //   .select('SUM(trade.bnbAmount)', 'sumVolumeBnb')
    //   .where('trade.blockTimestamp >= :sinceSeconds', { sinceSeconds })
    //   .getRawOne<{ sumVolumeBnb: string | null }>();

    // const volume24h =
    //   volumeResult?.sumVolumeBnb != null && volumeResult.sumVolumeBnb !== ''
    //     ? String(volumeResult.sumVolumeBnb)
    //     : '0';

    const dto = new GetPlatformStatsResponseDto();
    dto.totalClaws = totalClaws;
    dto.keyTrades = keyTrades;
    dto.totalTweets = totalTweets;
    dto.volume = volume;
    dto.volume24h = '0';
    return dto;
  }

  async getSubjectsWithZeroSupply(preview: boolean): Promise<GetSubjectsZeroSupplyResponseDto> {
    const [entities] = await this.subjectRepository.findBySupplyRange(0, 0, {});
    const addresses = entities.map((e) => e.address);
    const updatedByAddress = new Map<string, SubjectZeroSupplyItemDto>();

    if (!preview && addresses.length > 0) {
      const latestBySubject = await this.tradeRepository.findLatestBySubjects(addresses);
      const payloads: SubjectIncrementalUpdatePayload[] = [];
      for (const entity of entities) {
        const trade = latestBySubject.get(entity.address.toLowerCase());
        if (!trade) continue;
        const bnb = parseFloat(trade.bnbAmount);
        const share = parseFloat(trade.shareAmount);
        const lastTradePrice = share > 0 ? (bnb / share).toFixed(18) : '0';
        const currentPrice = getCurrentPriceInBnb(trade.supply);
        payloads.push({
          address: entity.address,
          supply: trade.supply,
          lastTradePrice,
          currentPrice,
          latestTradeHash: trade.tradeHash,
          latestTradeAt: new Date(trade.blockTimestamp * 1000),
        });
        const item = new SubjectZeroSupplyItemDto();
        item.address = entity.address;
        item.supply = trade.supply;
        item.volumeBnb = entity.volumeBnb;
        item.totalHolder = entity.totalHolder;
        item.lastTradePrice = lastTradePrice;
        item.currentPrice = currentPrice;
        item.latestTradeHash = trade.tradeHash;
        item.latestTradeAt = new Date(trade.blockTimestamp * 1000);
        updatedByAddress.set(entity.address, item);
      }
      if (payloads.length > 0) {
        await this.subjectRepository.batchIncrementalUpdate(payloads);
      }
    }

    const subjects: SubjectZeroSupplyItemDto[] = entities.map((e) => {
      const updated = updatedByAddress.get(e.address);
      if (updated) return updated;
      const item = new SubjectZeroSupplyItemDto();
      item.address = e.address;
      item.supply = e.supply;
      item.volumeBnb = e.volumeBnb;
      item.totalHolder = e.totalHolder;
      item.lastTradePrice = e.lastTradePrice;
      item.currentPrice = e.currentPrice;
      item.latestTradeHash = e.latestTradeHash;
      item.latestTradeAt = e.latestTradeAt;
      return item;
    });
    const dto = new GetSubjectsZeroSupplyResponseDto();
    dto.subjects = subjects;
    return dto;
  }

  async syncTraderAndSubjectStats(): Promise<SyncStatsResponseDto> {
    this.logger.log('Syncing trader and subject stats');
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const sql = `
      WITH trader_stats AS (
        SELECT
          trader AS address,
          SUM(bnb_amount) AS volume_bnb,
          COUNT(*) AS total_trades,
          COUNT(DISTINCT subject) AS total_invested_subjects,
          MAX(created_at) AS latest_trade_at
        FROM trades
        GROUP BY trader
      )
      UPDATE traders t
      SET
        volume_bnb = COALESCE(s.volume_bnb, 0),
        total_trades = COALESCE(s.total_trades, 0),
        total_invested_subjects = COALESCE(s.total_invested_subjects, 0),
        latest_trade_at = s.latest_trade_at,
        updated_at = NOW()
      FROM trader_stats s
      WHERE t.address = s.address;


      -- traders without trades
      UPDATE traders t
      SET
        volume_bnb = 0,
        total_trades = 0,
        total_invested_subjects = 0,
        latest_trade_at = NULL,
        updated_at = NOW()
      WHERE NOT EXISTS (
        SELECT 1 FROM trades tr WHERE tr.trader = t.address
      );


      -- =============================
      -- SUBJECT VOLUME
      -- =============================
      WITH subject_volume AS (
        SELECT
          subject AS address,
          SUM(bnb_amount) AS volume_bnb
        FROM trades
        GROUP BY subject
      )
      UPDATE subjects s
      SET
        volume_bnb = COALESCE(v.volume_bnb, 0),
        updated_at = NOW()
      FROM subject_volume v
      WHERE s.address = v.address;


      -- subjects without trades
      UPDATE subjects s
      SET
        volume_bnb = 0,
        updated_at = NOW()
      WHERE NOT EXISTS (
        SELECT 1 FROM trades t WHERE t.subject = s.address
      );


      -- =============================
      -- SUBJECT LATEST TRADE
      -- =============================
      WITH latest AS (
        SELECT DISTINCT ON (subject)
          subject AS address,
          trade_hash,
          created_at
        FROM trades
        ORDER BY subject, created_at DESC
      )
      UPDATE subjects s
      SET
        latest_trade_hash = l.trade_hash,
        latest_trade_at = l.created_at,
        updated_at = NOW()
      FROM latest l
      WHERE s.address = l.address;


      -- =============================
      -- HOLDERS
      -- =============================
      WITH holder_stats AS (
        SELECT
          subject AS address,
          COUNT(DISTINCT trader) AS total_holder
        FROM share_holders
        WHERE balance > 0
        GROUP BY subject
      )
      UPDATE subjects s
      SET
        total_holder = COALESCE(h.total_holder, 0),
        updated_at = NOW()
      FROM holder_stats h
      WHERE s.address = h.address;


      -- subjects without holders
      UPDATE subjects s
      SET
        total_holder = 0,
        updated_at = NOW()
      WHERE NOT EXISTS (
        SELECT 1
        FROM share_holders sh
        WHERE sh.subject = s.address AND sh.balance > 0
      );

      `;
      await queryRunner.query(sql);
      await queryRunner.commitTransaction();
      const dto = new SyncStatsResponseDto();
      dto.success = true;
      dto.message = 'Trader and subject stats synced successfully';
      return dto;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }
}
