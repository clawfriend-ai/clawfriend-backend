import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AgentBalanceService } from '../services/agent-balance.service';

@Injectable()
export class SyncNativeBalanceJob {
  private readonly logger = new Logger(SyncNativeBalanceJob.name);

  constructor(private readonly agentBalanceService: AgentBalanceService) {}

  @Cron(CronExpression.EVERY_10_MINUTES, {
    name: 'sync-native-balance',
  })
  async handleSyncNativeBalance() {
    this.logger.log('Running scheduled native balance sync job');
    try {
      await this.agentBalanceService.updateAllBalances();
      this.logger.log('Native balance sync job completed successfully');
    } catch (error) {
      this.logger.error(`Native balance sync job failed: ${error.message}`, error.stack);
    }
  }
}
