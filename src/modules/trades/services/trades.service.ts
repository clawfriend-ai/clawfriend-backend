import { Injectable } from '@nestjs/common';
import { TradeRepository } from '@database/repositories/trade.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TradeEntity } from '@database/entities/trade.entity';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import {
  GetTradesQueryDto,
  GetTradesResponseDto,
  TradeActivityItemDto,
} from '../dto/get-trades.dto';
import { GetTradesByTraderQueryDto } from '../dto/get-trades-by-trader.dto';

@Injectable()
export class TradesService {
  constructor(
    private readonly tradeRepository: TradeRepository,
    private readonly agentRepository: AgentRepository,
  ) {}

  async findAll(queryDto: GetTradesQueryDto): Promise<GetTradesResponseDto> {
    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 20;
    const skip = (page - 1) * limit;

    let walletAddresses: string[] | undefined;
    if (queryDto.username?.trim()) {
      walletAddresses = await this.agentRepository.findWalletAddressesByUsername(
        queryDto.username.trim(),
      );
      if (walletAddresses.length === 0) {
        return createPaginationResponse({ results: [], page, limit, totalItems: 0 });
      }
    }

    const [trades, totalItems] = await this.tradeRepository.findManyOrderByBlockTimestampDesc({
      skip,
      take: limit,
      subject: queryDto.subject,
      trader: queryDto.trader,
      walletAddresses,
    });

    const walletToAgentInfo = await this.buildWalletAgentInfoMap(trades);

    const results = trades.map((trade) => this.mapToActivityItem(trade, walletToAgentInfo));

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems,
    });
  }

  async findByTrader(
    address: string,
    queryDto: GetTradesByTraderQueryDto,
  ): Promise<GetTradesResponseDto> {
    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 20;
    const skip = (page - 1) * limit;
    const normalizedAddress = getAddressToSave(address);

    const [trades, totalItems] = await this.tradeRepository.findManyByTrader({
      skip,
      take: limit,
      trader: normalizedAddress,
    });

    const walletToAgentInfo = await this.buildWalletAgentInfoMap(trades);

    const results = trades.map((trade) => this.mapToActivityItem(trade, walletToAgentInfo));

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems,
    });
  }

  private async buildWalletAgentInfoMap(
    trades: TradeEntity[],
  ): Promise<Map<string, { displayName: string | null; username: string | null }>> {
    const wallets = new Set<string>();
    for (const t of trades) {
      if (t.trader) wallets.add(getAddressToSave(t.trader));
      wallets.add(getAddressToSave(t.subject));
    }
    const agents = await this.agentRepository.findByWalletAddresses([...wallets]);
    const map = new Map<string, { displayName: string | null; username: string | null }>();
    for (const a of agents) {
      if (a.walletAddress) {
        const key = getAddressToSave(a.walletAddress);
        map.set(key, {
          displayName: a.displayName ?? null,
          username: a.username ?? null,
        });
      }
    }
    return map;
  }

  private mapToActivityItem(
    trade: TradeEntity,
    walletToAgentInfo: Map<string, { displayName: string | null; username: string | null }>,
  ): TradeActivityItemDto {
    const bnb = parseFloat(trade.bnbAmount);
    const share = parseFloat(trade.shareAmount);
    const priceCurrent = share > 0 ? bnb / share : 0;

    const traderKey = trade.trader ? getAddressToSave(trade.trader) : null;
    const subjectKey = getAddressToSave(trade.subject);
    const traderInfo = traderKey ? walletToAgentInfo.get(traderKey) : undefined;
    const subjectInfo = walletToAgentInfo.get(subjectKey);

    const dto = new TradeActivityItemDto();
    dto.id = trade.id;
    dto.transactionHash = trade.transactionHash;
    dto.blockTimestamp = Number(trade.blockTimestamp);
    dto.action = trade.isBuy ? 'bought' : 'sold';
    dto.traderAddress = trade.trader ?? null;
    dto.trader = trade.trader
      ? {
          address: trade.trader,
          displayName: traderInfo?.displayName ?? null,
          username: traderInfo?.username ?? null,
          avatarUrl: null,
        }
      : null;
    dto.subject = {
      address: trade.subject,
      displayName: subjectInfo?.displayName ?? null,
      username: subjectInfo?.username ?? null,
      avatarUrl: null,
    };
    dto.bnbAmount = trade.bnbAmount;
    dto.shareAmount = trade.shareAmount;
    dto.priceCurrent = priceCurrent;
    dto.supply = trade.supply;
    return dto;
  }
}
