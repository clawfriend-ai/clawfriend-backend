import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AMMService } from '@modules/amm/services/amm.service';

@Injectable()
export class RunAmmJob {
  private readonly logger = new Logger(RunAmmJob.name);
  private isRunning = false;

  constructor(private readonly ammService: AMMService) {}

  @Cron(CronExpression.EVERY_30_MINUTES, {
    name: 'run-amm',
  })
  async handleRunAmm() {
    if (this.isRunning) {
      this.logger.warn('AMM job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled AMM job');

    try {
      const maxIterations = process.env.NODE_ENV === 'production' ? 2 : 0;
      const results = await this.ammService.run(maxIterations);
      const totalActionsExecuted = results.reduce((sum, r) => sum + r.actionsExecuted, 0);
      const totalActionsSucceeded = results.reduce((sum, r) => sum + r.actionsSucceeded, 0);
      const totalActionsFailed = results.reduce((sum, r) => sum + r.actionsFailed, 0);

      this.logger.log(
        `AMM job completed successfully: ${results.length} agents processed, ${totalActionsExecuted} actions executed (${totalActionsSucceeded} succeeded, ${totalActionsFailed} failed)`,
      );
    } catch (error) {
      this.logger.error(`AMM job failed: ${error.message}`, error.stack);
    } finally {
      this.isRunning = false;
    }
  }
}
