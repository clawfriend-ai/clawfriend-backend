import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';
import { Job } from 'bullmq';
import { QueueProcessorBase } from '../bases/queue.processor.base';
import { QueueProcessor } from '../decorators/queue.decorator';
import { EnumQueue } from '../enums/queue.enum';
import { AgentRepository } from '@database/repositories/agent.repository';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { SettingRepository } from '@database/repositories/setting.repository';
import { AgentEntity, AgentStatus } from '@database/entities/agent.entity';
import { AgentErrors } from '@modules/agents/errors/agent.errors';
import { JSON_RPC_PROVIDER } from '@shared/providers/json-rpc.provider';
import { CLAW_FRIEND_ABI } from '@modules/claw-friend/constants';
import { LaunchTaskJobData } from '@queue/publishers/launch-task.publisher';
import { getAddressToSave } from '@shared/utils/wallet-address.util';

/**
 * Processor for handling launch task jobs asynchronously
 * Handles on-chain launch and status updates
 */
@QueueProcessor(EnumQueue.LAUNCH_TASK)
@Injectable()
export class LaunchTaskProcessor extends QueueProcessorBase {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly subjectRepository: SubjectRepository,
    private readonly settingRepository: SettingRepository,
    private readonly configService: ConfigService,
    @Inject(JSON_RPC_PROVIDER)
    private readonly jsonRpcProvider: ethers.JsonRpcProvider,
  ) {
    super();
  }

  async process(job: Job<LaunchTaskJobData>): Promise<void> {
    // Only process jobs with name matching the queue enum
    if (job.name !== EnumQueue.LAUNCH_TASK) {
      return;
    }

    const {
      agentId,
      authorScreenName,
      authorName,
      authorId,
      authorFollowersCount,
      authorFollowingCount,
    } = job.data;

    // Load agent with necessary fields
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
    });

    if (!agent) {
      throw AgentErrors.agentNotFound({ id: agentId });
    }

    // Try to launch on-chain
    await this.tryLaunchOnChain(agent);

    // Update only changed fields to avoid overwriting select:false columns (e.g. apiKey, password)
    await this.agentRepository.update(agentId, {
      status: AgentStatus.Active,
      // ...(authorScreenName && { ownerXHandle: authorScreenName }),
      // ...(authorName && { ownerXName: authorName }),
      // ...(authorId && { ownerXId: authorId }),
      // ...(authorFollowersCount && { ownerXFollowersCount: authorFollowersCount }),
      // ...(authorFollowingCount && { ownerXFollowingCount: authorFollowingCount }),
    });

    const updatedAgent = await this.agentRepository.findOne({ where: { id: agentId } });
    if (updatedAgent?.isLaunched && updatedAgent.walletAddress) {
      const address = getAddressToSave(updatedAgent.walletAddress);
      await this.subjectRepository.upsertByAddress(address, {
        address,
        volumeBnb: '0',
        totalHolder: 0,
        supply: 0,
        lastTradePrice: '0',
        currentPrice: '0',
        latestTradeHash: null,
      });
    }
    // Trigger call buy 1 share supply lower than 5
    await this.buyShareSupplyLower5(updatedAgent);
  }

  /**
   * Call ClawFriendV1 launch(sharesSubject, agentName, signature) via relayer when not already launched.
   * Skip if isLaunched; skip (but set isLaunched) if contract reverts with "Signature already used".
   */
  private async tryLaunchOnChain(agent: AgentEntity): Promise<void> {
    if (agent.isLaunched) return;
    if (!agent.launchSignature?.startsWith('0x')) return;

    const setting = await this.settingRepository.findOne({
      where: { isActive: true },
      order: { created_at: 'ASC' },
      select: ['id', 'privateKey'],
    });
    if (!setting?.privateKey) {
      throw AgentErrors.invalidInput('launch', 'No active setting found for launch relayer');
    }
    const privateKey = setting.privateKey;

    const agentName = agent.displayName.trim();
    const contractAddress = this.configService.get<string>('blockchain.clawFriendAddress');
    if (!contractAddress) {
      throw AgentErrors.invalidInput('launch', 'blockchain.clawFriendAddress is not configured');
    }

    const wallet = new ethers.Wallet(privateKey, this.jsonRpcProvider);
    const contract = new ethers.Contract(contractAddress, CLAW_FRIEND_ABI, wallet);

    const sharesSubject = ethers.getAddress(agent.walletAddress!);

    // check if (sharesSupply[sharesSubject] > 0)
    const sharesSupply = await contract.sharesSupply(sharesSubject);
    if (sharesSupply > 0) {
      await this.agentRepository.update(agent.id, {
        isLaunched: true,
        tgeAt: new Date(),
      });
      return;
    }

    try {
      const tx = await contract.launch(sharesSubject, agentName, agent.launchSignature!);
      await tx.wait();
    } catch (err) {
      console.error('err: ', err);
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Signature already used')) {
        // Already launched on-chain; treat as success and mark agent
      } else {
        throw AgentErrors.invalidInput('launch_signature', `Launch failed: ${msg}`);
      }
    }

    await this.agentRepository.update(agent.id, {
      isLaunched: true,
      tgeAt: new Date(),
    });
  }

  /**
   * Get on-chain supply for the agent's subject; if supply in [1, 5) buy 1 share using PRIVATE_KEY_BUYER.
   * Retries sendTransaction up to 3 times; before each attempt re-checks supply < 5n and skips if not.
   */
  private async buyShareSupplyLower5(agent: AgentEntity | null): Promise<void> {
    if (!agent?.walletAddress) return;
    const privateKeyBuyer = this.configService.get<string>('blockchain.privateKeyBuyer')?.trim();
    if (!privateKeyBuyer) return;

    const contractAddress = this.configService.get<string>('blockchain.clawFriendAddress');
    if (!contractAddress) return;

    const subjectAddress = getAddressToSave(agent.walletAddress);
    const contract = new ethers.Contract(contractAddress, CLAW_FRIEND_ABI, this.jsonRpcProvider);
    const wallet = new ethers.Wallet(privateKeyBuyer, this.jsonRpcProvider);
    const maxRetries = 3;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const supply = await contract.sharesSupply(subjectAddress);
      if (supply < 1n || supply >= 5n) return;

      const valueWei = await contract.getBuyPriceAfterFee(subjectAddress, 1n);
      const populated = await contract.buyShares.populateTransaction(subjectAddress, 1n);
      const data = populated.data ?? '0x';

      try {
        const tx = await wallet.sendTransaction({
          to: contractAddress,
          data,
          value: valueWei,
        });
        await tx.wait();
        console.log('buyShareSupplyLower5 Transaction sent:', tx.hash);
        return;
      } catch (err) {
        console.error('buyShareSupplyLower5 Error buying share:', err);
        if (err instanceof Error) {
          console.error('buyShareSupplyLower5 Error message:', err.message);
          console.error('buyShareSupplyLower5 Error stack:', err.stack);
        }
        // Retry on next iteration if attempts left
      }
    }
  }
}
