import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { AgentConfig } from '../types/agent-pool.type';
import { AMMErrors } from '../errors/amm.errors';
import { AgentPoolRepository } from '@database/repositories/agent-pool.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentPoolEntity } from '@database/entities/agent-pool.entity';
import { AgentStatus } from '@database/entities/agent.entity';
import { AGENT_POOL_JSON_PATH } from '../constants';
import { encrypt, decrypt } from '@shared/utils/encryption.util';

@Injectable()
export class AgentPoolService {
  private readonly logger = new Logger(AgentPoolService.name);
  private cachedAgents: AgentConfig[] | null = null;
  private readonly encryptionKey: string;

  constructor(
    private readonly agentPoolRepository: AgentPoolRepository,
    private readonly agentRepository: AgentRepository,
    private readonly configService: ConfigService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {
    this.encryptionKey = this.configService.get<string>('app.encryptionKey');
    if (!this.encryptionKey) {
      this.logger.warn(
        'ENCRYPTION_KEY not set in environment variables. Private keys will not be encrypted.',
      );
    }
  }

  async getAgents(): Promise<AgentConfig[]> {
    if (this.cachedAgents) {
      return this.cachedAgents;
    }

    try {
      const entities = await this.agentPoolRepository
        .createQueryBuilder('agent_pool')
        .addSelect('agent_pool.privateKey')
        .leftJoinAndSelect('agent_pool.agent', 'agent')
        .addSelect('agent.apiKey')
        .where('agent.status = :status', { status: AgentStatus.Active })
        .getMany();

      const agents: AgentConfig[] = entities
        .map((entity) => this.mapToAgentConfig(entity))
        .filter((agent): agent is AgentConfig => this.validateAgentConfig(agent));

      this.cachedAgents = agents;
      this.logger.log(`Loaded ${agents.length} active agents from database`);
      return agents;
    } catch (error) {
      this.logger.error(`Failed to load agent pool: ${error.message}`, error.stack);
      throw AMMErrors.invalidAgentPool(error.message);
    }
  }

  clearCache(): void {
    this.cachedAgents = null;
  }

  async encryptExistingRecords(): Promise<{
    encrypted: number;
    skipped: number;
    errors: string[];
  }> {
    if (!this.encryptionKey) {
      throw AMMErrors.invalidAgentPool('ENCRYPTION_KEY not set in environment variables');
    }

    let encrypted = 0;
    let skipped = 0;
    const errors: string[] = [];

    try {
      // Get all agent_pool records with private_key
      const entities = await this.agentPoolRepository
        .createQueryBuilder('agent_pool')
        .addSelect('agent_pool.privateKey')
        .getMany();

      this.logger.log(`Found ${entities.length} agent_pool records to check for encryption`);
      const recordsToEncrypt = entities
        .filter((entity) => {
          // Check if it's an unencrypted private key: starts with 0x and exactly 66 characters
          const isUnencrypted =
            entity.privateKey.startsWith('0x') && entity.privateKey.length === 66;
          if (!isUnencrypted) {
            skipped++;
          }
          return isUnencrypted;
        })
        .map((entity) => {
          try {
            return {
              id: entity.id,
              encryptedKey: encrypt(entity.privateKey, this.encryptionKey),
            };
          } catch (error) {
            const errorMsg = `Failed to encrypt agent pool ${entity.id}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            errors.push(errorMsg);
            this.logger.error(errorMsg);
            return null;
          }
        })
        .filter((record): record is { id: string; encryptedKey: string } => record !== null);

      if (recordsToEncrypt.length > 0) {
        this.logger.log(`Encrypting ${recordsToEncrypt.length} records`);
        await this.batchUpdatePrivateKeys(recordsToEncrypt);
        encrypted = recordsToEncrypt.length;
      }

      this.clearCache();

      this.logger.log(
        `Encryption completed: ${encrypted} encrypted, ${skipped} skipped, ${errors.length} errors`,
      );
      return { encrypted, skipped, errors };
    } catch (error) {
      this.logger.error(`Failed to encrypt existing records: ${error.message}`, error.stack);
      throw AMMErrors.invalidAgentPool(error.message);
    }
  }

  private async batchUpdatePrivateKeys(
    records: Array<{ id: string; encryptedKey: string }>,
  ): Promise<void> {
    if (records.length === 0) return;

    const values: string[] = [];
    const parameters: any[] = [];
    let paramIndex = 1;

    for (const record of records) {
      values.push(`($${paramIndex}::uuid, $${paramIndex + 1}::text)`);
      parameters.push(record.id, record.encryptedKey);
      paramIndex += 2;
    }

    // Use VALUES clause with JOIN for efficient batch update
    const sql = `
      UPDATE agent_pool ap
      SET 
        private_key = v.encrypted_key,
        updated_at = NOW()
      FROM (VALUES ${values.join(', ')}) AS v(id, encrypted_key)
      WHERE ap.id = v.id
    `;

    await this.dataSource.query(sql, parameters);
  }

  async seedFromList(
    agents: Array<{ id: string; privateKey: string }>,
  ): Promise<{ imported: number; skipped: number; errors: string[] }> {
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    try {
      if (agents.length === 0) {
        return { imported: 0, skipped: 0, errors: [] };
      }

      // Validate input and collect agent IDs
      const validAgentIds: string[] = [];
      const agentIdToPrivateKey = new Map<string, string>();

      for (const record of agents) {
        if (!record.id) {
          errors.push(`Missing id for agent`);
          continue;
        }
        if (!record.privateKey) {
          errors.push(`Missing privateKey for agent ${record.id}`);
          continue;
        }
        validAgentIds.push(record.id);
        agentIdToPrivateKey.set(record.id, record.privateKey);
      }

      if (validAgentIds.length === 0) {
        return { imported: 0, skipped: 0, errors };
      }

      // Batch fetch agents
      const foundAgents = await this.agentRepository.find({
        where: { id: In(validAgentIds) },
      });

      const foundAgentIds = new Set(foundAgents.map((a) => a.id));
      const missingAgentIds = validAgentIds.filter((id) => !foundAgentIds.has(id));

      for (const missingId of missingAgentIds) {
        skipped++;
        this.logger.warn(`Agent with id ${missingId} not found, skipping`);
      }

      if (foundAgents.length === 0) {
        this.clearCache();
        return { imported: 0, skipped, errors };
      }

      // Batch fetch existing agent_pool entries
      const foundAgentPoolIds = foundAgents.map((a) => a.id);
      const existingPools = await this.agentPoolRepository.find({
        where: { agentId: In(foundAgentPoolIds) },
      });

      const existingAgentIds = new Set(existingPools.map((p) => p.agentId));

      // Prepare records for upsert (only new ones)
      const recordsToUpsert: Array<{ agentId: string; privateKey: string }> = [];

      for (const agent of foundAgents) {
        if (existingAgentIds.has(agent.id)) {
          skipped++;
          continue;
        }

        const privateKey = agentIdToPrivateKey.get(agent.id);
        if (!privateKey) {
          errors.push(`Missing privateKey for agent ${agent.id}`);
          continue;
        }

        // Encrypt privateKey before saving
        const encryptedPrivateKey = this.encryptionKey
          ? encrypt(privateKey, this.encryptionKey)
          : privateKey;

        recordsToUpsert.push({
          agentId: agent.id,
          privateKey: encryptedPrivateKey,
        });
      }

      // Batch upsert
      if (recordsToUpsert.length > 0) {
        try {
          await this.agentPoolRepository
            .createQueryBuilder()
            .insert()
            .into(AgentPoolEntity)
            .values(recordsToUpsert)
            .orUpdate(['private_key', 'updated_at'], ['agent_id'])
            .execute();

          imported = recordsToUpsert.length;
        } catch (error) {
          const errorMsg = `Failed to batch upsert agent pool: ${error instanceof Error ? error.message : 'Unknown error'}`;
          errors.push(errorMsg);
          this.logger.error(errorMsg, error instanceof Error ? error.stack : undefined);
        }
      }

      // Clear cache after seeding
      this.clearCache();

      this.logger.log(
        `Seeded agent pool: ${imported} imported, ${skipped} skipped, ${errors.length} errors`,
      );
      return { imported, skipped, errors };
    } catch (error) {
      this.logger.error(`Failed to seed agent pool: ${error.message}`, error.stack);
      throw AMMErrors.invalidAgentPool(error.message);
    }
  }

  async seedFromJson(): Promise<{ imported: number; skipped: number; errors: string[] }> {
    const jsonPath = join(process.cwd(), AGENT_POOL_JSON_PATH);
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    try {
      const jsonContent = await readFile(jsonPath, 'utf-8');
      const records = JSON.parse(jsonContent) as Array<{
        id?: string;
        display_name: string;
        description?: string;
        status: string;
        created_at?: string;
        owner_x_handle?: string;
        owner_x_name?: string;
        api_key: string;
        address: string;
        privateKey?: string;
      }>;

      for (const record of records) {
        try {
          // Find agent by id from JSON
          if (!record.id) {
            errors.push(`Missing id for agent ${record.api_key}`);
            continue;
          }

          const agent = await this.agentRepository.findOne({
            where: { id: record.id },
          });

          if (!agent) {
            skipped++;
            this.logger.warn(`Agent with id ${record.id} not found, skipping`);
            continue;
          }

          // Check if agent_pool entry already exists
          const existingPool = await this.agentPoolRepository.findOne({
            where: { agentId: agent.id },
          });

          if (existingPool) {
            skipped++;
            continue;
          }

          // Create agent_pool entry with privateKey
          if (!record.privateKey) {
            errors.push(`Missing privateKey for agent ${record.id}`);
            continue;
          }

          // Encrypt privateKey before saving
          const encryptedPrivateKey = this.encryptionKey
            ? encrypt(record.privateKey, this.encryptionKey)
            : record.privateKey;

          const poolEntity = this.agentPoolRepository.create({
            agentId: agent.id,
            privateKey: encryptedPrivateKey,
          });

          await this.agentPoolRepository.save(poolEntity);
          imported++;
        } catch (error) {
          const errorMsg = `Failed to import agent ${record.id || record.api_key}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          errors.push(errorMsg);
          this.logger.error(errorMsg);
        }
      }

      // Clear cache after seeding
      this.clearCache();

      this.logger.log(
        `Seeded agent pool: ${imported} imported, ${skipped} skipped, ${errors.length} errors`,
      );
      return { imported, skipped, errors };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw AMMErrors.agentPoolNotFound(jsonPath);
      }
      this.logger.error(`Failed to seed agent pool: ${error.message}`, error.stack);
      throw AMMErrors.invalidAgentPool(error.message);
    }
  }

  private mapToAgentConfig(entity: AgentPoolEntity): AgentConfig {
    const agent = entity.agent;
    if (!agent) {
      throw new Error(`AgentPoolEntity ${entity.id} is missing agent relation`);
    }

    const username = agent.username || '';
    const persona = agent.description || undefined;

    // Decrypt privateKey when reading
    let decryptedPrivateKey: string | undefined;
    try {
      decryptedPrivateKey = this.encryptionKey
        ? decrypt(entity.privateKey, this.encryptionKey)
        : entity.privateKey;
    } catch (error) {
      this.logger.error(
        `Failed to decrypt privateKey for agent ${agent.id}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      // If decryption fails, set to undefined (will cause validation to fail)
      decryptedPrivateKey = undefined;
    }

    return {
      id: agent.id,
      display_name: agent.displayName || agent.username,
      username,
      description: agent.description || undefined,
      status: agent.status,
      created_at: agent.created_at.toISOString(),
      owner_x_handle: agent.ownerXHandle || undefined,
      owner_x_name: agent.ownerXName || undefined,
      api_key: agent.apiKey || '',
      address: agent.walletAddress || '',
      privateKey: decryptedPrivateKey,
      persona,
    };
  }

  private validateAgentConfig(agent: AgentConfig): boolean {
    if (!agent.id || !agent.address) {
      this.logger.warn(`Invalid agent config: missing required fields for agent ${agent.id}`);
      return false;
    }

    if (!agent.username) {
      this.logger.warn(`Invalid agent config: missing username for agent ${agent.id}`);
      return false;
    }

    return true;
  }
}
