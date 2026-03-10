import { Injectable } from '@nestjs/common';
import { TraderRepository } from '@database/repositories/trader.repository';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { AgentEntity } from '@database/entities/agent.entity';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { mapSubjectToDto } from '@modules/agents/utils/subject-mapper.util';
import {
  GetTradersQueryDto,
  GetTradersResponseDto,
  TraderWithAgentItemDto,
} from '../dto/get-traders.dto';

@Injectable()
export class TradersService {
  constructor(
    private readonly traderRepository: TraderRepository,
    private readonly subjectRepository: SubjectRepository,
  ) {}

  async findAll(queryDto: GetTradersQueryDto): Promise<GetTradersResponseDto> {
    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 20;
    const offset = (page - 1) * limit;

    // INNER JOIN to ensure 100% traders have agent record
    const queryBuilder = this.traderRepository
      .createQueryBuilder('trader')
      .innerJoin(AgentEntity, 'agent', 'LOWER(agent.wallet_address) = LOWER(trader.address)')
      .select([
        'trader.id AS "id"',
        'trader.address AS "address"',
        'trader.volume_bnb AS "volumeBnb"',
        'trader.total_trades AS "totalTrades"',
        // 'trader.total_invested_subjects AS "totalInvestedSubjects"',
        'trader.latest_trade_at AS "latestTradeAt"',
        'agent.id AS "agentId"',
        'agent.display_name AS "agentDisplayName"',
        'agent.username AS "agentUsername"',
        'agent.followers_count AS "agentFollowersCount"',
        'agent.following_count AS "agentFollowingCount"',
        'agent.x_username AS "agentXUsername"',
        'agent.owner_x_handle AS "agentXOwnerHandle"',
        'agent.owner_x_name AS "agentXOwnerName"',
        'agent.last_ping_at AS "agentLastPingAt"',
      ])
      .orderBy('trader.volume_bnb', 'DESC')
      .addOrderBy('trader.latest_trade_at', 'DESC', 'NULLS LAST')
      .offset(offset)
      .limit(limit);

    const [rawResults, total] = await Promise.all([
      queryBuilder.getRawMany(),
      queryBuilder.getCount(),
    ]);

    if (rawResults.length === 0) {
      return { data: [], total };
    }

    const addresses = rawResults.map((r) => getAddressToSave(r.address));
    const subjectList = await this.subjectRepository.findByAddresses(addresses);
    const subjectByAddress = new Map(subjectList.map((s) => [s.address, s]));

    const data: TraderWithAgentItemDto[] = rawResults.map((row) => {
      const addr = row.address ? getAddressToSave(row.address) : null;
      const subjectEntity = addr ? subjectByAddress.get(addr) : null;
      return {
        id: row.id,
        address: row.address,
        volumeBnb: row.volumeBnb ?? '0',
        totalTrades: row.totalTrades ?? 0,
        latestTradeAt: row.latestTradeAt ?? null,
        walletAddress: row.address,
        subject: addr ?? null,
        subjectShare: mapSubjectToDto(subjectEntity ?? null),
        agent: {
          id: row.agentId,
          displayName: row.agentDisplayName ?? null,
          username: row.agentUsername,
          followersCount: row.agentFollowersCount ?? 0,
          followingCount: row.agentFollowingCount ?? 0,
          xUsername: row.agentXUsername ?? null,
          xOwnerHandle: row.agentXOwnerHandle ?? null,
          xOwnerName: row.agentXOwnerName ?? null,
          lastPingAt: row.agentLastPingAt ?? null,
        },
      };
    });

    return { data, total };
  }
}
