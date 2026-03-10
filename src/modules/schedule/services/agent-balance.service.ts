import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { ethers } from 'ethers';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentBalanceRepository } from '@database/repositories/agent-balance.repository';
import { CACHE_KEYS } from '@constants/cache-keys.constant';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import { JSON_RPC_PROVIDER } from '@shared/providers/json-rpc.provider';

@Injectable()
export class AgentBalanceService {
  private readonly logger = new Logger(AgentBalanceService.name);
  private readonly CHUNK_SIZE = 100; // Process 100 agents at a time for database operations
  private readonly RPC_FETCH_CHUNK_SIZE = 5; // Fetch balances in chunks of 5 to respect RPC rate limit (10/second)
  private readonly RPC_FETCH_DELAY_MS = 1100; // Delay between RPC fetch chunks to stay under 10/second limit

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agentBalanceRepository: AgentBalanceRepository,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
    @Inject(JSON_RPC_PROVIDER) private readonly provider: ethers.JsonRpcProvider,
  ) {}

  async updateAllBalances(): Promise<void> {
    this.logger.log('Starting balance update for all agents');

    let cursor: Date | null = null;
    let totalProcessed = 0;
    let totalUpdated = 0;
    let totalErrors = 0;

    try {
      while (true) {
        // Fetch next chunk of agents using cursor-based pagination
        const agentQueryBuilder = this.agentRepository
          .createQueryBuilder('a')
          .select(['a.id', 'a.walletAddress', 'a.created_at'])
          .where('a.walletAddress IS NOT NULL')
          .orderBy('a.created_at', 'ASC')
          .take(this.CHUNK_SIZE);

        if (cursor) {
          agentQueryBuilder.andWhere('a.created_at > :cursor', { cursor });
        }

        const agents = await agentQueryBuilder.getMany();

        if (agents.length === 0) {
          this.logger.log('No more agents to process');
          break;
        }

        this.logger.log(
          `Processing chunk: ${agents.length} agents (cursor: ${cursor ? cursor.toISOString() : 'start'})`,
        );

        try {
          // Filter out null wallet addresses (shouldn't happen, but safety check)
          const validAgents = agents.filter((agent) => agent.walletAddress !== null);
          if (validAgents.length === 0) {
            cursor = agents[agents.length - 1].created_at;
            continue;
          }

          // Fetch balances in batch - returns array of { balance, success } or null for failed
          const balanceResults = await this.fetchBalancesBatch(
            validAgents.map((agent) => agent.walletAddress),
          );

          // Filter to only agents where balance fetch succeeded
          const successfulResults: Array<{
            agent: { id: string; walletAddress: string };
            balance: bigint;
          }> = [];

          for (let i = 0; i < validAgents.length; i++) {
            const result = balanceResults[i];
            if (result !== null && result !== undefined) {
              successfulResults.push({
                agent: validAgents[i],
                balance: result,
              });
            }
          }

          // Only save balances that were successfully fetched
          if (successfulResults.length > 0) {
            const updatedCount = await this.saveBalancesBatch(
              successfulResults.map((r) => r.agent),
              successfulResults.map((r) => r.balance),
            );

            totalUpdated += updatedCount;
            this.logger.log(
              `Successfully fetched and saved ${updatedCount}/${validAgents.length} balances. Skipped ${validAgents.length - updatedCount} failed fetches.`,
            );
          } else {
            this.logger.warn(
              `No balances successfully fetched for this chunk of ${validAgents.length} agents. Skipping database update.`,
            );
          }

          totalProcessed += agents.length;

          // Update cursor to the last agent's created_at
          cursor = agents[agents.length - 1].created_at;

          this.logger.log(
            `Chunk processed: ${successfulResults.length}/${agents.length} balances updated. Total: ${totalProcessed} processed, ${totalUpdated} updated`,
          );
        } catch (error) {
          totalErrors++;
          this.logger.error(
            `Error processing chunk (cursor: ${cursor?.toISOString()}): ${error.message}`,
            error.stack,
          );
          // Continue to next chunk even if this one failed
          if (agents.length > 0) {
            cursor = agents[agents.length - 1].created_at;
          }
        }

        // If we got fewer agents than chunk size, we've reached the end
        if (agents.length < this.CHUNK_SIZE) {
          break;
        }
      }

      await this.cacheService.del(CACHE_KEYS.BALANCE_LEADERBOARD(1, 20));
      this.logger.log(
        `Balance update completed: ${totalProcessed} agents processed, ${totalUpdated} balances updated, ${totalErrors} chunks failed`,
      );
    } catch (error) {
      this.logger.error(`Fatal error in balance update: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Fetch balances for multiple addresses using batch RPC calls
   * Processes addresses in smaller chunks to respect RPC rate limit (10/second)
   * Falls back to individual calls if batch fails
   * Returns array where null indicates a failed fetch
   */
  private async fetchBalancesBatch(addresses: (string | null)[]): Promise<Array<bigint | null>> {
    const validAddresses = addresses.filter((addr): addr is string => addr !== null);

    if (validAddresses.length === 0) {
      return [];
    }

    const allBalances: Array<bigint | null> = [];

    // Process addresses in smaller chunks to respect rate limit
    for (let i = 0; i < validAddresses.length; i += this.RPC_FETCH_CHUNK_SIZE) {
      const chunk = validAddresses.slice(i, i + this.RPC_FETCH_CHUNK_SIZE);
      try {
        // Try to use batch RPC calls (eth_getBalance in parallel) for this chunk
        const balancePromises = chunk.map((address) => this.provider.getBalance(address));
        const chunkBalances = await Promise.all(balancePromises);
        allBalances.push(...chunkBalances);
      } catch (error) {
        this.logger.warn(
          `Batch RPC calls failed for chunk ${i}-${i + chunk.length}, falling back to individual calls: ${error.message}`,
        );

        // Fallback to individual calls with rate limiting - return null for failed fetches
        const INDIVIDUAL_CALL_DELAY_MS = 110; // ~9 calls/second to stay under 10/second limit

        for (const address of chunk) {
          try {
            const balance = await this.provider.getBalance(address);
            allBalances.push(balance);
            // Add delay between calls to respect rate limit
            await new Promise((resolve) => setTimeout(resolve, INDIVIDUAL_CALL_DELAY_MS));
          } catch (err) {
            this.logger.error(`Failed to fetch balance for ${address}: ${err.message}`);
            allBalances.push(null); // Return null to indicate failure
            // Still add delay even on error to respect rate limit
            await new Promise((resolve) => setTimeout(resolve, INDIVIDUAL_CALL_DELAY_MS));
          }
        }
      }

      // Add delay between chunks to respect rate limit (except for the last chunk)
      if (i + this.RPC_FETCH_CHUNK_SIZE < validAddresses.length) {
        await new Promise((resolve) => setTimeout(resolve, this.RPC_FETCH_DELAY_MS));
      }
    }

    return allBalances;
  }

  /**
   * Save balances to database using batch upsert by agent_id
   */
  private async saveBalancesBatch(
    agents: Array<{ id: string; walletAddress: string }>,
    balances: bigint[],
  ): Promise<number> {
    try {
      if (agents.length === 0) {
        return 0;
      }

      // Prepare entities for batch upsert
      const entities = agents.map((agent, i) => {
        const balance = balances[i] || 0n;
        return this.agentBalanceRepository.create({
          agentId: agent.id,
          walletAddress: agent.walletAddress,
          balance: ethers.formatEther(balance),
        });
      });

      // Batch upsert by agent_id
      await this.agentBalanceRepository.upsert(entities, ['agentId']);

      return entities.length;
    } catch (error) {
      this.logger.error(`Failed to save balances batch: ${error.message}`, error.stack);
      throw error;
    }
  }
}
