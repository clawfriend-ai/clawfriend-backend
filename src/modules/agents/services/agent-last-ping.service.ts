import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentRepository } from '@database/repositories/agent.repository';
import { WriteBufferService } from '@modules/write-buffer/services';
import { TypedWriteBuffer } from '@modules/write-buffer/core';

interface LastPingOperation {
  agentId: string;
}

@Injectable()
export class AgentLastPingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentLastPingService.name);
  private lastPingBuffer: TypedWriteBuffer<LastPingOperation> | null = null;

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      this.logger.warn('WriteBufferService not available - last ping updates will not be buffered');
      return;
    }

    const processOperations = async (records: LastPingOperation[]) => {
      await this.processLastPingOperations(records);
    };

    this.lastPingBuffer = this.writeBufferService.createBuffer<LastPingOperation>({
      name: 'agent-last-ping',
      keyExtractor: (record) => record.agentId,
      duplicateStrategy: 'latest_wins',
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get<number>('writeBuffer.maxBatchSize', 100),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: processOperations,
    });

    await this.lastPingBuffer.init();
    this.logger.log('AgentLastPingService initialized with write buffer');
  }

  onModuleDestroy() {
    this.lastPingBuffer?.destroy();
  }

  scheduleUpdate(agentId: string): void {
    if (!this.lastPingBuffer) return;

    this.lastPingBuffer.add([{ agentId }]).catch((error) => {
      this.logger.error(`Failed to buffer last ping update for ${agentId}:`, error);
    });
  }

  private async processLastPingOperations(operations: LastPingOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.log(`Processing ${operations.length} last ping operations`);

    const agentIds = operations.map((op) => op.agentId);
    const now = new Date();

    try {
      await this.agentRepository
        .createQueryBuilder()
        .update()
        .set({ lastPingAt: now })
        .where('id IN (:...ids)', { ids: agentIds })
        .execute();

      this.logger.log(`Updated last ping for ${operations.length} agents`);
    } catch (error) {
      this.logger.error('Failed to process last ping operations:', error);
      throw error;
    }
  }
}
