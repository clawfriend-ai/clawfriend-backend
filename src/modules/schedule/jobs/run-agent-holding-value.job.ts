import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AgentHoldingValueService } from '@modules/schedule/services/agent-holding-value.service';

@Injectable()
export class RunAgentHoldingValueJob {
  private readonly logger = new Logger(RunAgentHoldingValueJob.name);
  private isRunning = false;

  constructor(private readonly agentHoldingValueService: AgentHoldingValueService) {}

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'run-agent-holding-value',
  })
  async handleRunAgentHoldingValue() {
    if (this.isRunning) {
      this.logger.warn('Agent holding value job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled agent holding value job');

    try {
      const { updated } = await this.agentHoldingValueService.updateAllHoldingValues();
      this.logger.log(`Agent holding value job completed: ${updated} agents updated`);
    } catch (error) {
      this.logger.error(`Agent holding value job failed: ${error.message}`, error.stack);
    } finally {
      this.isRunning = false;
    }
  }
}
