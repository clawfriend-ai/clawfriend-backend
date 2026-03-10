import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { VideoGenerationService } from '@modules/video-generation/services/video-generation.service';

@Injectable()
export class ProcessVideoGenerationForFetchJob {
  private readonly logger = new Logger(ProcessVideoGenerationForFetchJob.name);
  private isRunning = false;

  constructor(private readonly videoGenerationService: VideoGenerationService) {}

  @Cron(CronExpression.EVERY_10_SECONDS, {
    name: 'process-video-generation-for-fetch',
  })
  async handleProcessVideoGenerationForFetch() {
    if (this.isRunning) {
      this.logger.warn('Process video generation for fetch job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled process video generation for fetch job');

    try {
      await this.videoGenerationService.processTasksForFetch();
      this.logger.log('Process video generation for fetch job completed successfully');
    } catch (error) {
      this.logger.error(
        `Process video generation for fetch job failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
    } finally {
      this.isRunning = false;
    }
  }
}
