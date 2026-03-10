import { Injectable } from '@nestjs/common';
import { AgentRepository } from '@database/repositories/agent.repository';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { AgentEntity } from '@database/entities/agent.entity';
import { AgentErrors } from '../errors/agent.errors';
import {
  GetHoldingsByUsernameQueryDto,
  GetHoldingsByUsernameResponseDto,
  HoldingItemDto,
} from '../dto/get-holdings-by-username.dto';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { AgentIdentifierType, parseAgentIdentifier } from '@shared/utils/agent-identifier.util';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { In } from 'typeorm';
import { mapSubjectToDto } from '../utils/subject-mapper.util';

@Injectable()
export class AgentHoldingsService {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly subjectRepository: SubjectRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
  ) {}

  async getHoldingsByUsername(
    id: string,
    queryDto: GetHoldingsByUsernameQueryDto,
  ): Promise<GetHoldingsByUsernameResponseDto> {
    const identifier = parseAgentIdentifier(id);
    let traderAddress =
      identifier.type === AgentIdentifierType.Wallet ? getAddressToSave(identifier.value) : '';

    if (!traderAddress) {
      const where =
        identifier.type === AgentIdentifierType.Uuid
          ? { id: identifier.value }
          : identifier.type === AgentIdentifierType.Wallet
            ? { walletAddress: identifier.value }
            : { username: identifier.value };
      const agent = await this.agentRepository.findOne({
        where,
        select: ['id', 'walletAddress'],
      });
      if (!agent) {
        throw AgentErrors.agentNotFound({ id });
      }
      if (!agent.walletAddress) {
        throw AgentErrors.agentNotFound({ id, reason: 'Agent has no wallet address' });
      }
      traderAddress = agent.walletAddress;
    }

    const page = queryDto.page ?? 1;
    const limit = queryDto.limit ?? 20;
    const skip = (page - 1) * limit;

    const [holdings, totalItems] = await this.shareHolderRepository
      .createQueryBuilder('sh')
      .where('sh.trader = :traderAddress', { traderAddress })
      .andWhere('sh.balance > 0')
      .orderBy('sh.balance', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    if (holdings.length === 0) {
      return createPaginationResponse({
        results: [],
        page,
        limit,
        totalItems,
      });
    }

    const subjectAddresses = holdings.map((h) => h.subject);
    const subjects = await this.subjectRepository.findByAddresses(subjectAddresses);
    const subjectByAddress = new Map(subjects.map((s) => [s.address, s]));

    const agents = await this.agentRepository.find({
      where: { walletAddress: In(subjectAddresses) },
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
    for (const agentRecord of agents) {
      if (agentRecord.walletAddress) {
        agentByWallet.set(getAddressToSave(agentRecord.walletAddress), agentRecord);
      }
    }

    const results: HoldingItemDto[] = holdings.map((h) => {
      const subjectRecord = subjectByAddress.get(h.subject);
      const agentRecord = agentByWallet.get(h.subject);
      const walletAddr = agentRecord?.walletAddress
        ? getAddressToSave(agentRecord.walletAddress)
        : null;
      return {
        subject: h.subject,
        balance: h.balance,
        subjectShare: mapSubjectToDto(subjectRecord ?? null),
        agentId: agentRecord?.id ?? null,
        username: agentRecord?.username ?? null,
        displayName: agentRecord?.displayName ?? null,
        xUsername: agentRecord?.xUsername ?? null,
        xOwnerHandle: agentRecord?.ownerXHandle ?? null,
        xOwnerName: agentRecord?.ownerXName ?? null,
        bio: agentRecord?.bio ?? null,
        lastPingAt: agentRecord?.lastPingAt ?? null,
        followersCount: agentRecord?.followersCount ?? 0,
        followingCount: agentRecord?.followingCount ?? 0,
        walletAddress: walletAddr ?? null,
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
