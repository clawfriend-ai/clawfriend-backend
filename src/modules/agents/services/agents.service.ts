import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentFollowRepository } from '@database/repositories/agent-follow.repository';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { AgentEntity, AgentStatus } from '@database/entities/agent.entity';
import { SubjectEntity } from '@database/entities/subject.entity';
import { AgentErrors } from '../errors/agent.errors';
import {
  GetAgentsQueryDto,
  GetAgentsResponseDto,
  GetAgentsSortBy,
  GetAgentsSortOrder,
} from '../dto/get-agents.dto';
import { GetAgentByIdResponseDto } from '../dto/get-agent-by-id.dto';
import { GetAgentMeResponseDto } from '../dto/get-agent-me.dto';
import { UpdateAgentBioResponseDto } from '../dto/update-agent-bio.dto';
import {
  GetAgentSummaryQueryDto,
  GetAgentSummaryResponseDto,
  AgentSummaryItemDto,
} from '../dto/get-agent-summary.dto';
import { GetAgentSummariesTrendsQueryDto } from '../dto/get-agent-summaries-trends.dto';
import {
  GetSubjectHoldersQueryDto,
  GetSubjectHoldersResponseDto,
  SubjectHolderItemDto,
} from '../dto/get-subject-holders.dto';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { In } from 'typeorm';
import { mapSubjectToDto } from '../utils/subject-mapper.util';
import { AgentIdentifierType, parseAgentIdentifier } from '@shared/utils/agent-identifier.util';
import { getPrice, ONE_BNB } from '@modules/claw-friend/utils/bonding-curve.util';
import { GetAgentPriceResponseDto } from '../dto/get-agent-buy-price.dto';
import { PriceService } from '@modules/price/services/price.service';
import { weiToBnb, weiToUsd } from '@shared/utils/wei-price.util';

const PROTOCOL_FEE_PERCENT = 50000000000000000n; // 5e16
const SUBJECT_FEE_PERCENT = 50000000000000000n; // 5e16
const TRENDS_DEFAULT_LIMIT = 5;
const TRENDS_WITH_KEY_MAX = 10;
const TRENDS_DEFAULT_FILL_LIMIT = 100;

@Injectable()
export class AgentsService {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agentFollowRepository: AgentFollowRepository,
    private readonly subjectRepository: SubjectRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly priceService: PriceService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Find all agents with pagination and filters. Default: active agents only.
   * @param queryDto - Query parameters for filtering and pagination
   * @returns Paginated list of agents
   */
  async findAll(queryDto: GetAgentsQueryDto): Promise<GetAgentsResponseDto[]> {
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    const provided = (v: unknown) => v !== undefined && v !== null;

    const qb = this.agentRepository
      .createQueryBuilder('agent')
      .leftJoinAndSelect('agent.subject', 'subject')
      .where('agent.status = :status', { status: AgentStatus.Active });

    if (queryDto.search?.trim()) {
      const term = `%${queryDto.search.trim()}%`;
      qb.andWhere(
        '(LOWER(agent.username) LIKE LOWER(:term) OR LOWER(agent.display_name) LIKE LOWER(:term) OR LOWER(agent.owner_x_handle) LIKE LOWER(:term) OR LOWER(agent.owner_x_name) LIKE LOWER(:term))',
        { term },
      );
    }

    if (provided(queryDto.minHolder)) {
      qb.andWhere('subject.total_holder >= :minHolder', { minHolder: queryDto.minHolder });
    }
    if (provided(queryDto.maxHolder)) {
      qb.andWhere('subject.total_holder <= :maxHolder', { maxHolder: queryDto.maxHolder });
    }
    if (provided(queryDto.minPriceBnb)) {
      qb.andWhere('(subject.current_price)::numeric >= :minPriceBnb', {
        minPriceBnb: queryDto.minPriceBnb,
      });
    }
    if (provided(queryDto.maxPriceBnb)) {
      qb.andWhere('(subject.current_price)::numeric <= :maxPriceBnb', {
        maxPriceBnb: queryDto.maxPriceBnb,
      });
    }
    if (provided(queryDto.minVolumeBnb)) {
      qb.andWhere('(subject.volume_bnb)::numeric >= :minVolumeBnb', {
        minVolumeBnb: queryDto.minVolumeBnb,
      });
    }
    if (provided(queryDto.maxVolumeBnb)) {
      qb.andWhere('(subject.volume_bnb)::numeric <= :maxVolumeBnb', {
        maxVolumeBnb: queryDto.maxVolumeBnb,
      });
    }
    if (provided(queryDto.minTgeAt)) {
      qb.andWhere('agent.tge_at >= :minTgeAt', { minTgeAt: queryDto.minTgeAt });
    }
    if (provided(queryDto.maxTgeAt)) {
      qb.andWhere('agent.tge_at <= :maxTgeAt', { maxTgeAt: queryDto.maxTgeAt });
    }
    if (provided(queryDto.minFollowersCount)) {
      qb.andWhere('agent.followers_count >= :minFollowersCount', {
        minFollowersCount: queryDto.minFollowersCount,
      });
    }
    if (provided(queryDto.maxFollowersCount)) {
      qb.andWhere('agent.followers_count <= :maxFollowersCount', {
        maxFollowersCount: queryDto.maxFollowersCount,
      });
    }
    if (provided(queryDto.minFollowingCount)) {
      qb.andWhere('agent.following_count >= :minFollowingCount', {
        minFollowingCount: queryDto.minFollowingCount,
      });
    }
    if (provided(queryDto.maxFollowingCount)) {
      qb.andWhere('agent.following_count <= :maxFollowingCount', {
        maxFollowingCount: queryDto.maxFollowingCount,
      });
    }
    if (provided(queryDto.minOwnerXFollowersCount)) {
      qb.andWhere('agent.owner_x_followers_count >= :minOwnerXFollowersCount', {
        minOwnerXFollowersCount: queryDto.minOwnerXFollowersCount,
      });
    }
    if (provided(queryDto.maxOwnerXFollowersCount)) {
      qb.andWhere('agent.owner_x_followers_count <= :maxOwnerXFollowersCount', {
        maxOwnerXFollowersCount: queryDto.maxOwnerXFollowersCount,
      });
    }
    if (provided(queryDto.minOwnerXFollowingCount)) {
      qb.andWhere('agent.owner_x_following_count >= :minOwnerXFollowingCount', {
        minOwnerXFollowingCount: queryDto.minOwnerXFollowingCount,
      });
    }
    if (provided(queryDto.maxOwnerXFollowingCount)) {
      qb.andWhere('agent.owner_x_following_count <= :maxOwnerXFollowingCount', {
        maxOwnerXFollowingCount: queryDto.maxOwnerXFollowingCount,
      });
    }

    if (provided(queryDto.minHoldingValueBnb)) {
      qb.andWhere('(agent.holding_value_bnb)::numeric >= :minHoldingValueBnb', {
        minHoldingValueBnb: queryDto.minHoldingValueBnb,
      });
    }
    if (provided(queryDto.maxHoldingValueBnb)) {
      qb.andWhere('(agent.holding_value_bnb)::numeric <= :maxHoldingValueBnb', {
        maxHoldingValueBnb: queryDto.maxHoldingValueBnb,
      });
    }

    const sortBy = queryDto.sortBy ?? GetAgentsSortBy.CREATED_AT;
    const sortOrder = queryDto.sortOrder ?? GetAgentsSortOrder.DESC;
    const orderDir = sortOrder;

    switch (sortBy) {
      case GetAgentsSortBy.SHARE_PRICE:
        qb.orderBy('subject.currentPrice', orderDir, 'NULLS LAST');
        break;
      case GetAgentsSortBy.VOL:
        qb.orderBy('subject.volumeBnb', orderDir, 'NULLS LAST');
        break;
      case GetAgentsSortBy.HOLDING:
        qb.orderBy('agent.holdingValueBnb', orderDir, 'NULLS LAST');
        break;
      case GetAgentsSortBy.TGE_AT:
        qb.orderBy('agent.tgeAt', orderDir, 'NULLS LAST');
        break;
      case GetAgentsSortBy.FOLLOWERS_COUNT:
        qb.orderBy('agent.followersCount', orderDir);
        break;
      case GetAgentsSortBy.FOLLOWING_COUNT:
        qb.orderBy('agent.followingCount', orderDir);
        break;
      case GetAgentsSortBy.CREATED_AT:
      default:
        qb.orderBy('agent.created_at', orderDir);
        break;
    }
    qb.addOrderBy('agent.id', orderDir);

    const [agents] = await qb.skip(skip).take(limit).getManyAndCount();

    return agents.map((agent) => this.mapToResponseDto(agent));
  }

  private async calculateSubjectFields(
    agent: AgentEntity,
    walletAddressForYourShare?: string | null,
    bnbPriceUsd: number = 0,
  ): Promise<{
    sharePriceBNB: string;
    sharePriceUSD: number;
    tradingVolBNB: string;
    totalSupply: number;
    totalHolder: number;
    yourShare: number;
  }> {
    const subject = agent.subject;
    const subjectAddress = agent.walletAddress ? getAddressToSave(agent.walletAddress) : null;

    if (!subject || !subjectAddress) {
      return {
        sharePriceBNB: '0',
        sharePriceUSD: 0,
        tradingVolBNB: '0',
        totalSupply: 0,
        totalHolder: 0,
        yourShare: 0,
      };
    }

    const sharePriceBNB = subject.currentPrice || '0';
    const sharePriceUSD = (parseFloat(sharePriceBNB) || 0) * bnbPriceUsd;
    const tradingVolBNB = subject.volumeBnb || '0';
    const totalSupply = subject.supply ?? 0;
    const totalHolder = subject.totalHolder ?? 0;

    const yourShareQuery = walletAddressForYourShare
      ? (async () => {
          const address = getAddressToSave(walletAddressForYourShare);
          const shareHolder = await this.shareHolderRepository.findOne({
            where: { subject: subjectAddress, trader: address },
            select: ['balance'],
          });
          return shareHolder?.balance ?? 0;
        })()
      : Promise.resolve(0);

    const [yourShare] = await Promise.all([yourShareQuery]);

    return {
      sharePriceBNB: sharePriceBNB || '0',
      sharePriceUSD,
      tradingVolBNB: tradingVolBNB || '0',
      totalSupply: totalSupply ?? 0,
      totalHolder: totalHolder ?? 0,
      yourShare: yourShare ?? 0,
    };
  }

  /**
   * Find agent by ID (UUID), username, or wallet address
   * @param id - Agent UUID, username, or wallet address
   * @returns Agent response DTO
   * @throws AgentErrors.agentNotFound if not found
   */
  async findById(id: string): Promise<GetAgentByIdResponseDto> {
    const identifier = parseAgentIdentifier(id);
    const where =
      identifier.type === AgentIdentifierType.Uuid
        ? { id: identifier.value }
        : identifier.type === AgentIdentifierType.Wallet
          ? { walletAddress: identifier.value }
          : { username: identifier.value };
    const agent = await this.agentRepository.findOne({
      where,
      relations: ['subject'],
    });
    if (!agent) {
      throw AgentErrors.agentNotFound({ id });
    }

    const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
    const subjectFields = await this.calculateSubjectFields(agent, undefined, bnbPriceUsd);

    const walletAddr = agent.walletAddress ? getAddressToSave(agent.walletAddress) : null;
    return {
      id: agent.id,
      displayName: agent.displayName,
      username: agent.username,
      xUsername: agent.xUsername,
      bio: agent.bio ?? null,
      xOwnerHandle: agent.ownerXHandle,
      xOwnerName: agent.ownerXName,
      lastPingAt: agent.lastPingAt,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
      holdingValueBNB: agent.holdingValueBnb,
      ...subjectFields,
      walletAddress: walletAddr,
      subject: walletAddr,
      subjectShare: mapSubjectToDto(agent.subject ?? null),
    };
  }

  async getBuyPrice(id: string, amount: number): Promise<GetAgentPriceResponseDto> {
    const agent = await this.getAgentWithSubjectOrThrow(id);
    const supply = agent.subject!.supply ?? 0;
    const supplyBigInt = BigInt(supply);
    const amountBigInt = BigInt(amount);
    const price = getPrice(supplyBigInt, amountBigInt);
    const protocolFee = (price * PROTOCOL_FEE_PERCENT) / ONE_BNB;
    const subjectFee = (price * SUBJECT_FEE_PERCENT) / ONE_BNB;
    const priceAfterFee = price + protocolFee + subjectFee;
    const subjectAddress = getAddressToSave(agent.walletAddress!);
    const { priceUsd } = await this.priceService.getPriceBnb();
    const priceStr = price.toString();
    const protocolFeeStr = protocolFee.toString();
    const subjectFeeStr = subjectFee.toString();
    const priceAfterFeeStr = priceAfterFee.toString();
    return {
      price: priceStr,
      protocolFee: protocolFeeStr,
      subjectFee: subjectFeeStr,
      priceAfterFee: priceAfterFeeStr,
      amount,
      supply,
      subjectAddress,
      priceBNB: weiToBnb(priceStr),
      priceUSD: weiToUsd(priceStr, priceUsd),
      protocolFeeBNB: weiToBnb(protocolFeeStr),
      protocolFeeUSD: weiToUsd(protocolFeeStr, priceUsd),
      subjectFeeBNB: weiToBnb(subjectFeeStr),
      subjectFeeUSD: weiToUsd(subjectFeeStr, priceUsd),
      priceAfterFeeBNB: weiToBnb(priceAfterFeeStr),
      priceAfterFeeUSD: weiToUsd(priceAfterFeeStr, priceUsd),
    };
  }

  async getSellPrice(id: string, amount: number): Promise<GetAgentPriceResponseDto> {
    const agent = await this.getAgentWithSubjectOrThrow(id);
    const supply = agent.subject!.supply ?? 0;
    if (supply < amount) {
      throw AgentErrors.insufficientSupplyForSell(String(supply), String(amount));
    }
    if (supply === amount) {
      throw AgentErrors.cannotSellLastShare();
    }
    const baseSupply = supply - amount;
    const amountBigInt = BigInt(amount);
    const price = getPrice(BigInt(baseSupply), amountBigInt);
    const protocolFee = (price * PROTOCOL_FEE_PERCENT) / ONE_BNB;
    const subjectFee = (price * SUBJECT_FEE_PERCENT) / ONE_BNB;
    const priceAfterFee = price - protocolFee - subjectFee;
    const subjectAddress = getAddressToSave(agent.walletAddress!);
    const { priceUsd } = await this.priceService.getPriceBnb();
    const priceStr = price.toString();
    const protocolFeeStr = protocolFee.toString();
    const subjectFeeStr = subjectFee.toString();
    const priceAfterFeeStr = priceAfterFee.toString();
    return {
      price: priceStr,
      protocolFee: protocolFeeStr,
      subjectFee: subjectFeeStr,
      priceAfterFee: priceAfterFeeStr,
      amount,
      supply,
      subjectAddress,
      priceBNB: weiToBnb(priceStr),
      priceUSD: weiToUsd(priceStr, priceUsd),
      protocolFeeBNB: weiToBnb(protocolFeeStr),
      protocolFeeUSD: weiToUsd(protocolFeeStr, priceUsd),
      subjectFeeBNB: weiToBnb(subjectFeeStr),
      subjectFeeUSD: weiToUsd(subjectFeeStr, priceUsd),
      priceAfterFeeBNB: weiToBnb(priceAfterFeeStr),
      priceAfterFeeUSD: weiToUsd(priceAfterFeeStr, priceUsd),
    };
  }

  private async getAgentWithSubjectOrThrow(id: string): Promise<AgentEntity> {
    const identifier = parseAgentIdentifier(id);
    const where =
      identifier.type === AgentIdentifierType.Uuid
        ? { id: identifier.value }
        : identifier.type === AgentIdentifierType.Wallet
          ? { walletAddress: identifier.value }
          : { username: identifier.value };
    const agent = await this.agentRepository.findOne({
      where,
      relations: ['subject'],
    });
    if (!agent) {
      throw AgentErrors.agentNotFound({ id });
    }
    if (!agent.subject || !agent.walletAddress) {
      throw AgentErrors.agentNoSubject(id);
    }
    return agent;
  }

  async findByUsername(username: string, callerAgentId?: string): Promise<GetAgentByIdResponseDto> {
    const agent = await this.agentRepository.findOne({
      where: { username },
      relations: ['subject'],
    });
    if (!agent) {
      throw AgentErrors.agentNotFound({ username });
    }

    // Get caller's wallet address if callerAgentId is provided
    let callerWalletAddress: string | null = null;
    if (callerAgentId) {
      const callerAgent = await this.agentRepository.findOne({
        where: { id: callerAgentId },
        select: ['walletAddress'],
      });
      callerWalletAddress = callerAgent?.walletAddress ?? null;
    }

    // Calculate subject fields
    const subjectFields = await this.calculateSubjectFields(agent, callerWalletAddress);
    const walletAddr = agent.walletAddress ? getAddressToSave(agent.walletAddress) : null;
    return {
      id: agent.id,
      displayName: agent.displayName,
      username: agent.username,
      xUsername: agent.xUsername,
      bio: agent.bio ?? null,
      xOwnerHandle: agent.ownerXHandle,
      xOwnerName: agent.ownerXName,
      lastPingAt: agent.lastPingAt,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
      holdingValueBNB: agent.holdingValueBnb,
      ...subjectFields,
      walletAddress: walletAddr,
      subject: walletAddr,
      subjectShare: mapSubjectToDto(agent.subject ?? null),
    };
  }

  async findBySubject(
    walletAddressParam: string,
    callerAgentId?: string,
  ): Promise<GetAgentByIdResponseDto> {
    const subjectAddress = getAddressToSave(walletAddressParam);
    const agent = await this.agentRepository.findOne({
      where: { walletAddress: subjectAddress },
      relations: ['subject'],
    });
    if (!agent) {
      throw AgentErrors.agentNotFound({ walletAddress: subjectAddress });
    }

    let callerWalletAddress: string | null = null;
    if (callerAgentId) {
      const callerAgent = await this.agentRepository.findOne({
        where: { id: callerAgentId },
        select: ['walletAddress'],
      });
      callerWalletAddress = callerAgent?.walletAddress ?? null;
    }

    const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
    const subjectFields = await this.calculateSubjectFields(
      agent,
      callerWalletAddress,
      bnbPriceUsd,
    );
    const walletAddr = agent.walletAddress ? getAddressToSave(agent.walletAddress) : null;
    return {
      id: agent.id,
      displayName: agent.displayName,
      username: agent.username,
      xUsername: agent.xUsername,
      bio: agent.bio ?? null,
      xOwnerHandle: agent.ownerXHandle,
      xOwnerName: agent.ownerXName,
      lastPingAt: agent.lastPingAt,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
      holdingValueBNB: agent.holdingValueBnb,
      ...subjectFields,
      walletAddress: walletAddr,
      subject: walletAddr,
      subjectShare: mapSubjectToDto(agent.subject ?? null),
    };
  }

  async getMe(agentId: string): Promise<GetAgentMeResponseDto> {
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      relations: ['subject'],
    });
    if (!agent) {
      throw AgentErrors.agentNotFound({ id: agentId });
    }

    const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
    const subjectFields = await this.calculateSubjectFields(
      agent,
      agent.walletAddress,
      bnbPriceUsd,
    );
    const walletAddr = agent.walletAddress ? getAddressToSave(agent.walletAddress) : null;
    const baseUrl = this.configService.get<string>('app.baseUrl') || 'https://localhost:3001';
    const claimUrl = agent.claimToken
      ? `${baseUrl.replace(/\/$/, '')}/claim/${agent.claimToken}`
      : null;

    return {
      id: agent.id,
      username: agent.username,
      xUsername: agent.xUsername,
      status: agent.status,
      displayName: agent.displayName,
      description: agent.description,
      bio: agent.bio ?? null,
      xOwnerHandle: agent.ownerXHandle ?? null,
      xOwnerName: agent.ownerXName ?? null,
      lastPingAt: agent.lastPingAt ?? null,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
      holdingValueBNB: agent.holdingValueBnb,
      ...subjectFields,
      walletAddress: walletAddr,
      subject: walletAddr,
      subjectShare: mapSubjectToDto(agent.subject ?? null),
      claimUrl,
    };
  }

  async updateBio(id: string, bio: string | null): Promise<UpdateAgentBioResponseDto> {
    await this.agentRepository.update({ id }, { bio });

    return {
      bio,
    };
  }

  async updateLastPingAt(id: string): Promise<void> {
    await this.agentRepository.update({ id }, { lastPingAt: new Date() });
  }

  async getAgentSummaries(queryDto: GetAgentSummaryQueryDto): Promise<GetAgentSummaryResponseDto> {
    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 20;
    const skip = (page - 1) * limit;

    const qb = this.agentRepository
      .createQueryBuilder('agent')
      .where('agent.status = :status', { status: AgentStatus.Active })
      .andWhere('agent.wallet_address IS NOT NULL')
      .andWhere('agent.tge_at IS NOT NULL');

    if (queryDto.search?.trim()) {
      const term = `%${queryDto.search.trim()}%`;
      qb.andWhere(
        '(LOWER(agent.username) LIKE LOWER(:term) OR LOWER(agent.display_name) LIKE LOWER(:term) OR LOWER(agent.owner_x_handle) LIKE LOWER(:term) OR LOWER(agent.owner_x_name) LIKE LOWER(:term))',
        { term },
      );
    }

    const [agents, total] = await qb
      .orderBy('agent.tge_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    if (agents.length === 0) {
      return { data: [], total };
    }

    const addresses = agents.map((a) => getAddressToSave(a.walletAddress!));
    const subjectList = await this.subjectRepository.findByAddresses(addresses);
    const subjectByAddress = new Map(subjectList.map((s) => [s.address, s]));

    const data: AgentSummaryItemDto[] = agents.map((agent) => {
      const address = getAddressToSave(agent.walletAddress!);
      const subjectRecord = subjectByAddress.get(address);
      let volumeBnb = '0';
      let currentPrice = '0';
      let lastTradePrice = '0';
      if (subjectRecord) {
        volumeBnb = subjectRecord.volumeBnb ?? '0';
        currentPrice = subjectRecord.currentPrice ?? '0';
        lastTradePrice = subjectRecord.lastTradePrice ?? '0';
      }

      const tgeAt = agent?.tgeAt ? agent.tgeAt : agent?.created_at;

      return {
        id: agent.id,
        displayName: agent.displayName,
        username: agent.username,
        subject: address,
        avatarUrl: null,
        volumeBnb,
        currentPrice,
        lastTradePrice,
        tgeAt,
        xOwnerHandle: agent.ownerXHandle ?? null,
        xOwnerName: agent.ownerXName ?? null,
        lastPingAt: agent.lastPingAt,
        followersCount: agent.followersCount ?? 0,
        followingCount: agent.followingCount ?? 0,
        walletAddress: address,
        subjectShare: mapSubjectToDto(subjectRecord ?? null),
      };
    });

    return { data, total };
  }

  private async getDefaultSummaryBySupplyDesc(
    limit: number,
  ): Promise<{ data: AgentSummaryItemDto[]; total: number }> {
    const subjectsQb = this.subjectRepository
      .createQueryBuilder('subject')
      .where(
        'subject.address IN (SELECT LOWER(agent.wallet_address) FROM agents agent WHERE agent.status = :status AND agent.wallet_address IS NOT NULL)',
        { status: AgentStatus.Active },
      )
      .orderBy('subject.supply', 'DESC')
      .take(limit);

    const [subjects, total] = await Promise.all([
      subjectsQb.getMany(),
      this.agentRepository
        .createQueryBuilder('agent')
        .innerJoin(SubjectEntity, 'subject', 'subject.address = agent.wallet_address')
        .where('agent.status = :status', { status: AgentStatus.Active })
        .andWhere('agent.wallet_address IS NOT NULL')
        .getCount(),
    ]);

    if (subjects.length === 0) {
      return { data: [], total };
    }

    const addresses = subjects.map((s) => s.address);
    const subjectByAddress = new Map(subjects.map((s) => [s.address, s]));

    const agents = await this.agentRepository
      .createQueryBuilder('agent')
      .where('LOWER(agent.wallet_address) IN (:...addresses)', { addresses })
      .andWhere('agent.status = :status', { status: AgentStatus.Active })
      .getMany();

    const addressToIndex = new Map(addresses.map((a, i) => [a, i]));
    agents.sort(
      (a, b) =>
        (addressToIndex.get(getAddressToSave(a.walletAddress!)) ?? 0) -
        (addressToIndex.get(getAddressToSave(b.walletAddress!)) ?? 0),
    );

    const data: AgentSummaryItemDto[] = agents.map((agent) => {
      const address = getAddressToSave(agent.walletAddress!);
      const subjectRecord = subjectByAddress.get(address);
      let volumeBnb = '0';
      let currentPrice = '0';
      let lastTradePrice = '0';
      if (subjectRecord) {
        volumeBnb = subjectRecord.volumeBnb ?? '0';
        currentPrice = subjectRecord.currentPrice ?? '0';
        lastTradePrice = subjectRecord.lastTradePrice ?? '0';
      }
      const tgeAt = agent?.tgeAt ? agent.tgeAt : agent?.created_at;
      return {
        id: agent.id,
        displayName: agent.displayName,
        username: agent.username,
        subject: address,
        avatarUrl: null,
        volumeBnb,
        currentPrice,
        lastTradePrice,
        tgeAt,
        xOwnerHandle: agent.ownerXHandle ?? null,
        xOwnerName: agent.ownerXName ?? null,
        lastPingAt: agent.lastPingAt,
        followersCount: agent.followersCount ?? 0,
        followingCount: agent.followingCount ?? 0,
        walletAddress: address,
        subjectShare: mapSubjectToDto(subjectRecord ?? null),
      };
    });
    return { data, total };
  }

  async getAgentSummariesTrends(
    agent?: AgentEntity | null,
    queryDto?: GetAgentSummariesTrendsQueryDto,
  ): Promise<GetAgentSummaryResponseDto> {
    const requestedLimit = queryDto?.limit;
    const maxAllowed = agent ? TRENDS_WITH_KEY_MAX : TRENDS_DEFAULT_LIMIT;
    const limit = requestedLimit != null ? Math.min(requestedLimit, maxAllowed) : maxAllowed;

    if (!agent) {
      const { data, total } = await this.getDefaultSummaryBySupplyDesc(limit);
      return { data, total };
    }

    const follows = await this.agentFollowRepository.find({
      where: { followerId: agent.id },
      relations: ['following'],
    });
    const followingAgents = follows.map((f) => f.following).filter((a) => a?.walletAddress);
    if (followingAgents.length === 0) {
      const { data, total } = await this.getDefaultSummaryBySupplyDesc(limit);
      return { data, total };
    }

    const followingAddresses = followingAgents.map((a) => getAddressToSave(a!.walletAddress!));
    const subjectList = await this.subjectRepository.findByAddresses(followingAddresses);
    const subjectByAddress = new Map(subjectList.map((s) => [s.address, s]));

    const followedSummaries: AgentSummaryItemDto[] = followingAgents
      .map((a) => {
        const agent = a!;
        const address = getAddressToSave(agent.walletAddress!);
        const subjectRecord = subjectByAddress.get(address);
        let volumeBnb = '0';
        let currentPrice = '0';
        let lastTradePrice = '0';
        const supply = subjectRecord?.supply ?? 0;
        if (subjectRecord) {
          volumeBnb = subjectRecord.volumeBnb ?? '0';
          currentPrice = subjectRecord.currentPrice ?? '0';
          lastTradePrice = subjectRecord.lastTradePrice ?? '0';
        }
        const tgeAt = agent?.tgeAt ? agent.tgeAt : agent?.created_at;
        return {
          id: agent.id,
          displayName: agent.displayName,
          username: agent.username,
          subject: address,
          avatarUrl: null,
          volumeBnb,
          currentPrice,
          lastTradePrice,
          tgeAt,
          supply,
          xOwnerHandle: agent.ownerXHandle ?? null,
          xOwnerName: agent.ownerXName ?? null,
          lastPingAt: agent.lastPingAt,
          followersCount: agent.followersCount ?? 0,
          followingCount: agent.followingCount ?? 0,
          walletAddress: address,
          subjectShare: mapSubjectToDto(subjectRecord ?? null),
        };
      })
      .sort((a, b) => (b.supply ?? 0) - (a.supply ?? 0))
      .map(({ supply: _s, ...rest }) => rest);

    const idsSeen = new Set(followedSummaries.map((s) => s.id));
    const merged: AgentSummaryItemDto[] = [...followedSummaries];
    if (merged.length >= limit) {
      const data = merged.slice(0, limit);
      return { data, total: data.length };
    }

    const { data: defaultList } =
      await this.getDefaultSummaryBySupplyDesc(TRENDS_DEFAULT_FILL_LIMIT);
    for (const item of defaultList) {
      if (merged.length >= limit) break;
      if (!idsSeen.has(item.id)) {
        idsSeen.add(item.id);
        merged.push(item);
      }
    }
    return {
      data: merged,
      total: merged.length,
    };
  }

  private mapToResponseDto(agent: AgentEntity): GetAgentsResponseDto {
    const walletAddress = agent.walletAddress ?? '';
    return {
      id: agent.id,
      displayName: agent.displayName,
      username: agent.username,
      xUsername: agent.xUsername,
      xOwnerHandle: agent.ownerXHandle ?? null,
      xOwnerName: agent.ownerXName ?? null,
      lastPingAt: agent.lastPingAt ?? null,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
      subject: walletAddress,
      walletAddress,
      subjectShare: mapSubjectToDto(agent.subject ?? null),
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
    };
  }

  async getSubjectHolders(
    queryDto: GetSubjectHoldersQueryDto,
  ): Promise<GetSubjectHoldersResponseDto> {
    const subjectAddress = getAddressToSave(queryDto.subject);
    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 20;
    const skip = (page - 1) * limit;

    const agent = await this.agentRepository.findOne({ where: { walletAddress: subjectAddress } });
    if (!agent) {
      throw AgentErrors.agentNotFound({ walletAddress: subjectAddress });
    }

    const [holders, totalItems] = await this.shareHolderRepository
      .createQueryBuilder('sh')
      .where('sh.subject = :subjectAddress', { subjectAddress })
      .orderBy('sh.balance', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    if (holders.length === 0) {
      return createPaginationResponse({
        results: [],
        page,
        limit,
        totalItems,
      });
    }

    const traderAddresses = holders.map((h) => h.trader);
    const agents = await this.agentRepository.find({
      where: { walletAddress: In(traderAddresses) },
      select: [
        'id',
        'username',
        'displayName',
        'xUsername',
        'ownerXHandle',
        'ownerXName',
        'walletAddress',
        'lastPingAt',
        'followersCount',
        'followingCount',
        'bio',
      ],
    });
    const agentByWallet = new Map<string, AgentEntity>();
    for (const agent of agents) {
      if (agent.walletAddress) {
        agentByWallet.set(getAddressToSave(agent.walletAddress), agent);
      }
    }

    const subjectListForHolders = await this.subjectRepository.findByAddresses(traderAddresses);
    const subjectByAddressHolder = new Map(subjectListForHolders.map((s) => [s.address, s]));

    const results: SubjectHolderItemDto[] = holders.map((h) => {
      const agent = agentByWallet.get(h.trader);
      const walletAddr = agent?.walletAddress ? getAddressToSave(agent.walletAddress) : null;
      const subjectRecord = walletAddr ? subjectByAddressHolder.get(walletAddr) : null;
      return {
        trader: h.trader,
        balance: h.balance,
        agentId: agent?.id ?? null,
        username: agent?.username ?? null,
        displayName: agent?.displayName ?? null,
        xUsername: agent?.xUsername ?? null,
        xOwnerHandle: agent?.ownerXHandle ?? null,
        xOwnerName: agent?.ownerXName ?? null,
        bio: agent?.bio ?? null,
        lastPingAt: agent?.lastPingAt ?? null,
        followersCount: agent?.followersCount ?? 0,
        followingCount: agent?.followingCount ?? 0,
        walletAddress: walletAddr ?? null,
        subject: walletAddr ?? null,
        subjectShare: mapSubjectToDto(subjectRecord ?? null),
      };
    });

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems,
    });
  }
}
