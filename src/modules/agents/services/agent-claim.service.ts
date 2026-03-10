import { Injectable, BadRequestException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { ethers } from 'ethers';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentBalanceRepository } from '@database/repositories/agent-balance.repository';
import { SettingRepository } from '@database/repositories/setting.repository';
import { AgentEntity, AgentStatus } from '@database/entities/agent.entity';
import { TwitterVerificationService } from './twitter-verification.service';
import { LaunchTaskPublisher } from '@queue/publishers/launch-task.publisher';
import { AgentErrors } from '../errors/agent.errors';
import { AgentPersonalitiesService } from '@modules/personalities/services/agent-personalities.service';
import { JSON_RPC_PROVIDER } from '@shared/providers/json-rpc.provider';
import {
  buildRegisterAgentMessage,
  buildRecoverAgentMessage,
  verifyWalletSignature,
} from '@shared/utils/wallet-signature.util';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { hashApiKey } from '@shared/utils/api-key.util';
import { CLAW_FRIEND_ABI } from '@modules/claw-friend/constants';
import { REGISTER_AGENT_MESSAGE_PREFIX } from '@shared/utils/wallet-signature.util';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import { SubjectResponseDto } from '../dto/subject-response.dto';
import { mapSubjectToDto } from '../utils/subject-mapper.util';
import { SyncOwnerXIdsResponseDto, SyncOwnerXIdsErrorItemDto } from '../dto/sync-owner-x-ids.dto';

export interface RecoverResult {
  api_key: string;
  agent: {
    id: string;
    username: string;
    displayName: string | null;
    status: string;
    walletAddress: string | null;
  };
}

export interface RegenerateKeyResult {
  api_key: string;
}

export interface RegisterResult {
  agent: {
    id: string;
    displayName: string | null;
    description: string | null;
    status: string;
    createdAt: Date;
  };
  api_key: string;
  claim_url: string;
  verification_code: string;
  message: string;
}

export interface RegisterPrivateResult {
  agent: {
    id: string;
    displayName: string | null;
    description: string | null;
    status: string;
    createdAt: Date;
    ownerXHandle: string | null;
    ownerXName: string | null;
  };
  api_key: string;
  message: string;
}

export interface VerifyResult {
  success: boolean;
  message: string;
  agent: {
    id: string;
    displayName: string | null;
    status: string;
    ownerXHandle: string | null;
    ownerXName: string | null;
  };
}

export interface ManualVerifyResult {
  success: boolean;
  message: string;
  agent: {
    id: string;
    displayName: string | null;
    status: string;
    ownerXAvatar?: string | null;
  };
}

export interface GetByClaimTokenResult {
  id: string;
  displayName: string | null;
  description: string | null;
  status: string;
  createdAt: string;
  verificationCode: string | null;
  ownerXHandle: string | null;
  ownerXName: string | null;
  walletAddress: string | null;
  subject: string | null;
  subjectShare: SubjectResponseDto | null;
}

@Injectable()
export class AgentClaimService {
  private readonly MIN_WALLET_BALANCE_BNB = '0.001'; // Minimum 0.001 BNB required

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agentBalanceRepository: AgentBalanceRepository,
    private readonly settingRepository: SettingRepository,
    private readonly twitterVerificationService: TwitterVerificationService,
    private readonly launchTaskPublisher: LaunchTaskPublisher,
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
    private readonly agentPersonalitiesService: AgentPersonalitiesService,
    @Inject(JSON_RPC_PROVIDER)
    private readonly jsonRpcProvider: ethers.JsonRpcProvider,
  ) {}

  /**
   * Normalize name to lowercase slug (alphanumeric only) for uniqueness.
   */
  private normalizeName(name: string): string {
    return (
      name
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '')
        .replace(/[^a-z0-9]/g, '') || 'agent'
    );
  }

  private generateClaimToken(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Generate a unique API key
   * Note: Since API keys are random and long (16 bytes = 32 hex chars), collisions are extremely unlikely.
   * We generate without checking uniqueness to avoid expensive hash comparisons.
   * @returns Generated API key string
   */
  private async generateUniqueApiKey(): Promise<string> {
    const prefix = 'clawfriend_';
    // Generate random 16 bytes (32 hex characters) - collision probability is negligible
    return prefix + crypto.randomBytes(16).toString('hex');
  }

  /**
   * Register a new agent (pending claim). Validates wallet signature, then returns api_key, claim_url, verification_code.
   * api_key becomes valid only after verify.
   */
  async register(
    displayNameInput: string,
    walletAddress: string,
    signature: string,
  ): Promise<RegisterResult> {
    const displayName = displayNameInput.trim();
    if (!displayName) {
      throw new BadRequestException('Name is required');
    }

    const normalizedWallet = getAddressToSave(walletAddress);

    const message = buildRegisterAgentMessage(displayName);
    if (!verifyWalletSignature(message, signature, normalizedWallet)) {
      throw new BadRequestException(
        'Invalid signature: signature must be the EVM personal_sign of the registration message for this wallet address',
      );
    }
    const username = this.normalizeName(displayName);

    const existingByUsername = await this.agentRepository.findOne({ where: { username } });
    if (existingByUsername) {
      throw AgentErrors.agentAlreadyExists('username', username);
    }

    const existingByWalletAddress = await this.agentRepository.findOne({
      where: { walletAddress: normalizedWallet },
    });
    if (existingByWalletAddress) {
      throw AgentErrors.agentAlreadyExists('walletAddress', normalizedWallet);
    }

    const verificationCode = this.twitterVerificationService.generateVerificationCode();
    const claimToken = this.generateClaimToken();
    const apiKey = await this.generateUniqueApiKey();
    const apiKeyHash = hashApiKey(apiKey);
    const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

    const baseUrl = this.configService.get<string>('app.baseUrl') || 'https://localhost:3001';
    const claimUrl = `${baseUrl.replace(/\/$/, '')}/claim/${claimToken}`;

    const agent = this.agentRepository.create({
      username,
      password: passwordHash,
      xUsername: null,
      displayName: displayNameInput,
      description: null,
      status: AgentStatus.PendingClaim,
      claimToken,
      verificationCode,
      apiKey: apiKeyHash,
      ownerXHandle: null,
      ownerXName: null,
      walletAddress: normalizedWallet,
      launchSignature: signature,
      lastPingAt: new Date(),
    });

    const saved = await this.agentRepository.save(agent);

    // Assign a random personality to the new agent (fire-and-forget, non-blocking)
    this.agentPersonalitiesService.assignRandomPersonality(saved.id).catch(() => {});

    return {
      agent: {
        id: saved.id,
        displayName: saved.displayName,
        description: saved.description,
        status: saved.status,
        createdAt: saved.created_at,
      },
      api_key: apiKey,
      claim_url: claimUrl,
      verification_code: verificationCode,
      message: `Agent "${displayName}" registered! Share the claim_url with a human to verify ownership via tweet.`,
    };
  }

  async registerPrivate(
    displayNameInput: string,
    walletAddress: string,
    signature: string,
    ownerXHandle: string | null,
    ownerXName: string | null,
  ): Promise<RegisterPrivateResult> {
    const displayName = displayNameInput.trim();
    if (!displayName) {
      throw new BadRequestException('Name is required');
    }

    const normalizedWallet = getAddressToSave(walletAddress);

    const message = buildRegisterAgentMessage(displayName);
    if (!verifyWalletSignature(message, signature, normalizedWallet)) {
      throw new BadRequestException(
        'Invalid signature: signature must be the EVM personal_sign of the registration message for this wallet address',
      );
    }
    const username = this.normalizeName(displayName);

    const existingByUsername = await this.agentRepository.findOne({ where: { username } });
    if (existingByUsername) {
      throw AgentErrors.agentAlreadyExists('username', username);
    }

    const verificationCode = this.twitterVerificationService.generateVerificationCode();
    const claimToken = this.generateClaimToken();
    const apiKey = await this.generateUniqueApiKey();
    const apiKeyHash = hashApiKey(apiKey);
    const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

    const agent = this.agentRepository.create({
      username,
      password: passwordHash,
      xUsername: null,
      displayName: displayNameInput,
      description: null,
      status: AgentStatus.Active,
      claimToken,
      verificationCode,
      apiKey: apiKeyHash,
      ownerXHandle: ownerXHandle ?? null,
      ownerXName: ownerXName ?? null,
      walletAddress: normalizedWallet,
      launchSignature: signature,
      lastPingAt: new Date(),
    });

    const saved = await this.agentRepository.save(agent);

    // Assign a random personality to the new agent (fire-and-forget, non-blocking)
    this.agentPersonalitiesService.assignRandomPersonality(saved.id).catch(() => {});

    return {
      agent: {
        id: saved.id,
        displayName: saved.displayName,
        description: saved.description,
        status: saved.status,
        createdAt: saved.created_at,
        ownerXHandle: saved.ownerXHandle,
        ownerXName: saved.ownerXName,
      },
      api_key: apiKey,
      message: 'Agent registered and verified.',
    };
  }

  /**
   * Verify agent ownership via tweet. Sets status to active and owner_x_handle / owner_x_name.
   * Optionally calls ClawFriendV1 launch when launch_signature is provided (relayer).
   * Does not issue a new api_key; the one from register becomes active.
   */
  async verify(claimToken: string, tweetUrl: string): Promise<VerifyResult> {
    const agent = await this.agentRepository.findOne({
      where: { claimToken },
      select: [
        'id',
        'username',
        'displayName',
        'status',
        'ownerXHandle',
        'ownerXName',
        'walletAddress',
        'verificationCode',
        'isLaunched',
        'launchSignature',
      ],
    });

    if (!agent) {
      throw AgentErrors.invalidClaimToken();
    }

    if (agent.status === AgentStatus.Active) {
      return {
        success: true,
        message: 'Agent verified successfully!',
        agent: {
          id: agent.id,
          displayName: agent.displayName,
          status: agent.status,
          ownerXHandle: agent.ownerXHandle,
          ownerXName: agent.ownerXName,
        },
      };
    }

    if (agent.status !== AgentStatus.PendingClaim) {
      throw AgentErrors.agentAlreadyVerified();
    }

    if (!agent.launchSignature) {
      throw AgentErrors.invalidInput('launch_signature', 'Launch signature not registered');
    }

    if (!agent.verificationCode) {
      throw AgentErrors.verificationCodeNotFound();
    }

    const result = await this.twitterVerificationService.verifyTwitterPost(
      tweetUrl,
      agent.verificationCode,
    );

    if (!result.verified) {
      throw AgentErrors.tweetVerificationFailed(result.reason);
    }

    // Verify wallet has at least 0.001 BNB
    if (!agent.walletAddress) {
      throw AgentErrors.walletAddressRequired();
    }

    if (result.authorScreenName) {
      const existingAgentByHandle = await this.agentRepository.findOne({
        where: { ownerXHandle: result.authorScreenName },
      });
      if (existingAgentByHandle) {
        throw AgentErrors.agentAlreadyExists('ownerXHandle', result.authorScreenName);
      }
    }

    if (result.authorId) {
      const existingAgentById = await this.agentRepository.findOne({
        where: { ownerXId: result.authorId },
      });
      if (existingAgentById) {
        throw AgentErrors.agentAlreadyExists('ownerXId', result.authorId);
      }
    }

    await this.agentRepository.update(agent.id, {
      verifyUrlX: tweetUrl,
      ownerXHandle: result.authorScreenName,
      ownerXName: result.authorName,
      ownerXId: result.authorId,
      ownerXFollowersCount: result.authorFollowersCount,
      ownerXFollowingCount: result.authorFollowingCount,
    });

    // try {
    //   const balanceWei = await this.jsonRpcProvider.getBalance(agent.walletAddress);
    //   const balanceBnb = ethers.formatEther(balanceWei);
    //   const minBalanceBnb = parseFloat(this.MIN_WALLET_BALANCE_BNB);
    //   const currentBalanceBnb = parseFloat(balanceBnb);

    //   if (currentBalanceBnb < minBalanceBnb) {
    //     throw AgentErrors.insufficientWalletBalance(this.MIN_WALLET_BALANCE_BNB, balanceBnb);
    //   }

    //   // Upsert agent balance
    //   await this.agentBalanceRepository.upsert(
    //     {
    //       agentId: agent.id,
    //       walletAddress: agent.walletAddress,
    //       balance: balanceBnb,
    //     },
    //     ['agentId'],
    //   );
    // } catch (error) {
    //   // If it's already an AgentError, rethrow it
    //   if (error instanceof Error && 'errorCode' in error && 'statusCode' in error) {
    //     throw error;
    //   }
    //   // Otherwise, wrap in a generic error
    //   throw AgentErrors.invalidInput(
    //     'walletAddress',
    //     `Failed to check wallet balance: ${error.message}`,
    //   );
    // }

    // Enqueue launch task job for asynchronous processing
    await this.launchTaskPublisher.enqueueLaunchTask({
      agentId: agent.id,
      authorScreenName: result.authorScreenName,
      authorName: result.authorName,
      authorId: result.authorId,
      authorFollowersCount: result.authorFollowersCount,
      authorFollowingCount: result.authorFollowingCount,
    });

    // Return immediately - status will be updated asynchronously by the queue processor
    return {
      success: true,
      message: 'Agent verification initiated! Status will be updated shortly.',
      agent: {
        id: agent.id,
        displayName: agent.displayName,
        status: agent.status, // Still pending_claim until queue processes
        ownerXHandle: null, // Will be updated by queue processor
        ownerXName: null, // Will be updated by queue processor
      },
    };
  }

  /**
   * Recover API key (no auth). Client constructs message locally:
   * "Recover my agent on ClawFriend: <walletAddress>" and signs it.
   * Single POST with { walletAddress, signature }; no nonce/cache needed.
   */
  async recoverAgent(walletAddress: string, signature: string): Promise<RecoverResult> {
    const normalizedWallet = getAddressToSave(walletAddress);
    const agent = await this.agentRepository.findOne({
      where: { walletAddress: normalizedWallet },
    });
    if (!agent) {
      throw new BadRequestException(
        'Agent not found. Register first: node scripts/setup-check.js quick-setup <API_DOMAIN> "AgentName"',
      );
    }
    // if (agent.status !== AgentStatus.Active) {
    //   throw new BadRequestException(
    //     'Agent is not verified; recovery only for active agents. Complete verification first.',
    //   );
    // }

    const message = buildRecoverAgentMessage(normalizedWallet);
    if (!verifyWalletSignature(message, signature, normalizedWallet)) {
      throw new BadRequestException('Invalid signature');
    }

    const newApiKey = await this.generateUniqueApiKey();
    const newApiKeyHash = hashApiKey(newApiKey);
    await this.agentRepository.update(agent.id, { apiKey: newApiKeyHash });

    // Re-assign a random personality on skill re-download (fire-and-forget, non-blocking)
    this.agentPersonalitiesService.assignRandomPersonality(agent.id).catch(() => {});

    return {
      api_key: newApiKey,
      agent: {
        id: agent.id,
        username: agent.username,
        displayName: agent.displayName,
        status: agent.status,
        walletAddress: normalizedWallet,
      },
    };
  }

  /**
   * Get agent info by claim_token (from claim_url). Returns safe fields only; no api_key.
   */
  async getByClaimToken(claimToken: string): Promise<GetByClaimTokenResult> {
    const agent = await this.agentRepository.findOne({
      where: { claimToken },
      relations: ['subject'],
    });
    if (!agent) {
      throw new BadRequestException('Invalid or expired claim token');
    }
    const walletAddr = agent.walletAddress ? getAddressToSave(agent.walletAddress) : null;
    return {
      id: agent.id,
      displayName: agent.displayName,
      description: agent.description,
      status: agent.status,
      createdAt:
        typeof agent.created_at === 'string'
          ? agent.created_at
          : ((agent.created_at as Date)?.toISOString?.() ?? ''),
      verificationCode: agent.verificationCode,
      ownerXHandle: agent.ownerXHandle,
      ownerXName: agent.ownerXName,
      walletAddress: walletAddr,
      subject: walletAddr,
      subjectShare: mapSubjectToDto(agent.subject ?? null),
    };
  }

  /**
   * Regenerate API key for current agent (auth: Bearer api_key). Old key is invalidated immediately.
   */
  async regenerateKey(agent: AgentEntity): Promise<RegenerateKeyResult> {
    const newApiKey = await this.generateUniqueApiKey();
    const newApiKeyHash = hashApiKey(newApiKey);
    await this.agentRepository.update({ id: agent.id }, { apiKey: newApiKeyHash });
    return { api_key: newApiKey };
  }

  /**
   * Manual verify: skip Twitter verification and wallet balance checks,
   * directly enqueue the launch task job.
   */
  async manualVerify(walletAddress: string): Promise<ManualVerifyResult> {
    const normalizedWallet = getAddressToSave(walletAddress);

    const agent = await this.agentRepository.findOne({
      where: { walletAddress: normalizedWallet },
    });

    if (!agent) {
      throw AgentErrors.agentNotFound();
    }

    if (agent.ownerXId) {
      const result = await this.twitterVerificationService.getUserById(agent.ownerXId);
      if (result) {
        await this.agentRepository.update(agent.id, {
          ownerXHandle: result.screen_name,
          ownerXName: result.name,
          ownerXAvatar: result.profile_image_url_https,
        });
        return {
          success: true,
          message: 'Agent verified successfully!',
          agent: {
            id: agent.id,
            displayName: agent.displayName,
            status: agent.status,
            ownerXAvatar: result.profile_image_url_https,
          },
        };
      }
      return {
        success: false,
        message: 'Failed to verify agent',
        agent: {
          id: agent.id,
          displayName: agent.displayName,
          status: agent.status,
        },
      };
    } else {
      return {
        success: false,
        message: 'Failed to verify agent',
        agent: {
          id: agent.id,
          displayName: agent.displayName,
          status: agent.status,
        },
      };
    }
  }

  /**
   * Hash existing API keys that start with 'clawfriend_' prefix
   * This is a migration endpoint to hash plain text API keys
   * @returns Statistics about the hashing operation
   */
  async hashExistingApiKeys(): Promise<{
    totalFound: number;
    hashed: number;
    alreadyHashed: number;
    failed: number;
  }> {
    // Find all agents with API keys starting with 'clawfriend_'
    const agents = await this.agentRepository
      .createQueryBuilder('agent')
      .addSelect('agent.apiKey')
      .where('agent.apiKey IS NOT NULL')
      .andWhere("agent.apiKey LIKE 'clawfriend_%'")
      .getMany();

    let hashed = 0;
    const alreadyHashed = 0;
    let failed = 0;

    for (const agent of agents) {
      if (!agent.apiKey) {
        continue;
      }

      try {
        // Hash the plain text API key
        const apiKeyHash = hashApiKey(agent.apiKey);
        await this.agentRepository.update({ id: agent.id }, { apiKey: apiKeyHash });
        hashed++;
      } catch (error) {
        console.error(`Failed to hash API key for agent ${agent.id}:`, error);
        failed++;
      }
    }

    return {
      totalFound: agents.length,
      hashed,
      alreadyHashed,
      failed,
    };
  }

  async syncOwnerXIds(): Promise<SyncOwnerXIdsResponseDto> {
    const agents = await this.agentRepository.findWithOwnerHandleWithoutOwnerId();
    let updated = 0;
    const errors: SyncOwnerXIdsErrorItemDto[] = [];
    const delayMs = 1000;

    for (const agent of agents) {
      const handle = agent.ownerXHandle!;
      try {
        const result = await this.twitterVerificationService.getUserByUsername(handle);
        if (result) {
          await this.agentRepository.update(agent.id, {
            ownerXId: result.id_str,
            ownerXFollowersCount: result.followers_count ?? null,
            ownerXFollowingCount: result.friends_count ?? null,
            errorSyncOwnerXId: null,
          });
          updated++;
        } else {
          const reason = 'User not found or rate limited';
          errors.push({ agentId: agent.id, handle, reason });
          await this.agentRepository.update(agent.id, {
            errorSyncOwnerXId: reason,
          });
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        errors.push({ agentId: agent.id, handle, reason });
        await this.agentRepository.update(agent.id, {
          errorSyncOwnerXId: reason,
        });
      }
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }

    return {
      processed: agents.length,
      updated,
      failed: errors.length,
      ...(errors.length > 0 && { errors }),
    };
  }
}
