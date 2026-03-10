import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import { CACHE_KEYS, CACHE_TTL } from '@shared/constants/cache-keys.constant';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import {
  GetPositionValueLeaderboardQueryDto,
  GetPositionValueLeaderboardResponseDto,
  GetPositionValueLeaderboardWrapperResponseDto,
} from '../dto/get-position-value-leaderboard.dto';
import { mapSubjectToDto } from '../utils/subject-mapper.util';

@Injectable()
export class AgentPositionValueLeaderboardService {
  private readonly logger = new Logger(AgentPositionValueLeaderboardService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly subjectRepository: SubjectRepository,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Get position value leaderboard sorted by position value descending
   * Position value = sum of (shareHolder.balance * subject.currentPrice) for all holdings
   * @param queryDto - Query parameters for pagination
   * @returns Leaderboard entries with agent info and position value, plus total count
   */
  async getLeaderboard(
    queryDto: GetPositionValueLeaderboardQueryDto,
  ): Promise<GetPositionValueLeaderboardWrapperResponseDto> {
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    const cacheKey = CACHE_KEYS.POSITION_VALUE_LEADERBOARD(page, limit);
    const totalCacheKey = `${cacheKey}:total`;

    // Try to get from cache first
    const cached = await this.cacheService.get<GetPositionValueLeaderboardResponseDto[]>(cacheKey);
    const cachedTotal = await this.cacheService.get<number>(totalCacheKey);
    if (cached && cached.length > 0 && cachedTotal !== null && cachedTotal !== undefined) {
      this.logger.log(
        `Cache hit: Found position value leaderboard page ${page}, limit ${limit} in cache`,
      );
      return {
        data: cached,
        total: cachedTotal,
      };
    }

    // Cache miss - fetch from database
    this.logger.log(
      `Cache miss: Fetching position value leaderboard page ${page}, limit ${limit} from database`,
    );

    // Optimized query using CTE to:
    // 1. Calculate position values in CTE (simpler GROUP BY, leverages existing indexes)
    // 2. Filter out zero position values in HAVING clause
    // 3. Join agent info only for final results (reduces join complexity)
    // 4. Use window function for total count (avoids separate count query)
    // Performance notes:
    // - Uses existing indexes: IDX_share_holders_trader_subject, IDX_subjects_address
    // - Addresses are already normalized (lowercase) when saved, so no LOWER() needed
    const query = `
      WITH position_values AS (
        SELECT 
          sh.trader,
          SUM(sh.balance * CAST(s.current_price AS DECIMAL)) as position_value
        FROM share_holders sh
        INNER JOIN subjects s ON sh.subject = s.address
        GROUP BY sh.trader
        HAVING SUM(sh.balance * CAST(s.current_price AS DECIMAL)) > 0
      ),
      ranked_agents AS (
        SELECT 
          agent.id as "agent_id",
          agent.display_name as "agent_displayName",
          agent.username as "agent_username",
          agent.x_username as "agent_xUsername",
          agent.owner_x_handle as "agent_ownerXHandle",
          agent.owner_x_name as "agent_ownerXName",
          agent.last_ping_at as "agent_lastPingAt",
          agent.wallet_address as "agent_walletAddress",
          pv.position_value::text as "positionValueBNB",
          COALESCE(agent_subject.volume_bnb, '0') as "volumeBnb",
          COALESCE(agent_subject.current_price, '0') as "currentPrice",
          COALESCE(agent_subject.last_trade_price, '0') as "lastTradePrice",
          COUNT(*) OVER() as "total_count"
        FROM position_values pv
        INNER JOIN agents agent ON agent.wallet_address = pv.trader
        LEFT JOIN subjects agent_subject ON agent_subject.address = agent.wallet_address
        WHERE agent.wallet_address IS NOT NULL
        ORDER BY pv.position_value DESC
        LIMIT $1 OFFSET $2
      )
      SELECT * FROM ranked_agents
    `;

    const results = await this.dataSource.query(query, [limit, skip]);

    // Extract total count from window function (available in all rows)
    const total =
      results.length > 0 && results[0].total_count
        ? parseInt(results[0].total_count.toString(), 10)
        : 0;

    const addresses =
      results.length > 0
        ? results.map((row: any) => getAddressToSave(row.agent_walletAddress || ''))
        : [];
    const subjectList =
      addresses.length > 0 ? await this.subjectRepository.findByAddresses(addresses) : [];
    const subjectByAddress = new Map(subjectList.map((s) => [s.address, s]));

    const result = results.map((row: any, index: number) => {
      const walletAddr = row.agent_walletAddress ? getAddressToSave(row.agent_walletAddress) : null;
      const subjectEntity = walletAddr ? subjectByAddress.get(walletAddr) : null;
      return {
        agentId: row.agent_id,
        agentDisplayName: row.agent_displayName ?? null,
        agentUsername: row.agent_username || '',
        agentXUsername: row.agent_xUsername || null,
        agentXOwnerHandle: row.agent_ownerXHandle ?? null,
        agentXOwnerName: row.agent_ownerXName ?? null,
        lastPingAt: row.agent_lastPingAt,
        positionValueBNB: row.positionValueBNB || '0',
        walletAddress: row.agent_walletAddress || '',
        volumeBnb: row.volumeBnb ?? '0',
        currentPrice: row.currentPrice ?? '0',
        lastTradePrice: row.lastTradePrice ?? '0',
        subject: walletAddr,
        subjectShare: mapSubjectToDto(subjectEntity ?? null),
        rank: skip + index + 1,
      };
    });

    // Cache the result for 1 minute (position values update every 10 minutes)
    await this.cacheService.set(cacheKey, result, CACHE_TTL.SHORT);
    await this.cacheService.set(totalCacheKey, total, CACHE_TTL.SHORT);

    this.logger.log(
      `Cached position value leaderboard page ${page}, limit ${limit} for ${CACHE_TTL.SHORT} seconds`,
    );

    return {
      data: result,
      total,
    };
  }
}
