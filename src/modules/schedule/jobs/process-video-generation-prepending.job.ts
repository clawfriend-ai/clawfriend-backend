import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { VideoGenerationService } from '@modules/video-generation/services/video-generation.service';

@Injectable()
export class ProcessVideoGenerationPrependingJob {
  private readonly logger = new Logger(ProcessVideoGenerationPrependingJob.name);
  private isRunning = false;

  constructor(private readonly videoGenerationService: VideoGenerationService) {}

  @Cron(CronExpression.EVERY_10_SECONDS, {
    name: 'process-video-generation-prepending',
  })
  async handleProcessVideoGenerationPrepending() {
    if (this.isRunning) {
      this.logger.warn('Process video generation prepending job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled process video generation prepending job');

    try {
      await this.videoGenerationService.processPrependingTasks();
      this.logger.log('Process video generation prepending job completed successfully');
    } catch (error) {
      this.logger.error(
        `Process video generation prepending job failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
    } finally {
      this.isRunning = false;
    }
  }
}
