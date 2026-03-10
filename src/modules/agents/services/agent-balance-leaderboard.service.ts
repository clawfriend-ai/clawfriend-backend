import { Injectable, Logger } from '@nestjs/common';
import { AgentBalanceRepository } from '@database/repositories/agent-balance.repository';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import { CACHE_KEYS, CACHE_TTL } from '@shared/constants/cache-keys.constant';
import {
  GetBalanceLeaderboardQueryDto,
  GetBalanceLeaderboardResponseDto,
  GetBalanceLeaderboardWrapperResponseDto,
} from '../dto/get-balance-leaderboard.dto';
import { mapSubjectToDto } from '../utils/subject-mapper.util';

@Injectable()
export class AgentBalanceLeaderboardService {
  private readonly logger = new Logger(AgentBalanceLeaderboardService.name);

  constructor(
    private readonly agentBalanceRepository: AgentBalanceRepository,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Get balance leaderboard sorted by balance descending
   * @param queryDto - Query parameters for pagination
   * @returns Leaderboard entries with agent info and balance, plus total count
   */
  async getLeaderboard(
    queryDto: GetBalanceLeaderboardQueryDto,
  ): Promise<GetBalanceLeaderboardWrapperResponseDto> {
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    const cacheKey = CACHE_KEYS.BALANCE_LEADERBOARD(page, limit);
    const totalCacheKey = `${cacheKey}:total`;

    // Try to get from cache first
    const cached = await this.cacheService.get<GetBalanceLeaderboardResponseDto[]>(cacheKey);
    const cachedTotal = await this.cacheService.get<number>(totalCacheKey);
    if (cached && cached.length > 0 && cachedTotal !== null && cachedTotal !== undefined) {
      this.logger.log(`Cache hit: Found leaderboard page ${page}, limit ${limit} in cache`);
      return {
        data: cached,
        total: cachedTotal,
      };
    }

    // Cache miss - fetch from database
    this.logger.log(`Cache miss: Fetching leaderboard page ${page}, limit ${limit} from database`);

    // Get total count
    const total = await this.agentBalanceRepository.count();

    const queryBuilder = this.agentBalanceRepository
      .createQueryBuilder('ab')
      .leftJoinAndSelect('ab.agent', 'agent')
      .leftJoinAndSelect('agent.subject', 'subject')
      .select([
        'ab.id',
        'ab.agentId',
        'ab.balance',
        'ab.walletAddress',
        'agent.id',
        'agent.displayName',
        'agent.username',
        'agent.xUsername',
        'agent.ownerXHandle',
        'agent.ownerXName',
        'agent.lastPingAt',
        'subject.id',
        'subject.address',
        'subject.volumeBnb',
        'subject.lastTradePrice',
        'subject.currentPrice',
        'subject.supply',
        'subject.latestTradeHash',
        'subject.latestTradeAt',
      ])
      .orderBy('ab.balance', 'DESC')
      .skip(skip)
      .take(limit);

    const balances = await queryBuilder.getMany();

    const result = balances.map((balance, index) => ({
      agentId: balance.agentId,
      agentDisplayName: balance.agent?.displayName ?? null,
      agentUsername: balance.agent?.username || '',
      agentXUsername: balance.agent?.xUsername || null,
      agentXOwnerHandle: balance.agent?.ownerXHandle ?? null,
      agentXOwnerName: balance.agent?.ownerXName ?? null,
      lastPingAt: balance.agent?.lastPingAt,
      balance: balance.balance,
      walletAddress: balance.walletAddress,
      volumeBnb: balance.agent?.subject?.volumeBnb ?? '0',
      currentPrice: balance.agent?.subject?.currentPrice ?? '0',
      lastTradePrice: balance.agent?.subject?.lastTradePrice ?? '0',
      subject: balance.walletAddress ?? null,
      subjectShare: mapSubjectToDto(balance.agent?.subject ?? null),
      rank: skip + index + 1,
    }));

    // Cache the result for 1 minute (balances update every 10 minutes)
    await this.cacheService.set(cacheKey, result, CACHE_TTL.SHORT);
    await this.cacheService.set(totalCacheKey, total, CACHE_TTL.SHORT);

    this.logger.log(
      `Cached leaderboard page ${page}, limit ${limit} for ${CACHE_TTL.SHORT} seconds`,
    );

    return {
      data: result,
      total,
    };
  }
}
