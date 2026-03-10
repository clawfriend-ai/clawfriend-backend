import { Injectable, Inject, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QueueProcessorBase } from '../bases/queue.processor.base';
import { QueueProcessor } from '../decorators/queue.decorator';
import { EnumQueue } from '../enums/queue.enum';
import { VideoGenerationTaskRepository } from '@database/repositories/video-generation-task.repository';
import { VideoGenerationTaskEntity } from '@database/entities/video-generation-task.entity';
import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';
import { VIDEO_GENERATION_PROVIDER } from '@modules/video-generation/services/video-generation.service';
import type { IVideoGenerationProvider } from '@modules/video-generation/interfaces/video-generation-provider.interface';
import { VideoGenerationFetchJobData } from '../publishers/video-generation-fetch.publisher';
import { UploadService } from '@modules/upload/services/upload.service';

@QueueProcessor(EnumQueue.VIDEO_GENERATION_FETCH, { concurrency: 1 })
@Injectable()
export class VideoGenerationFetchProcessor extends QueueProcessorBase {
  private readonly logger = new Logger(VideoGenerationFetchProcessor.name);

  constructor(
    private readonly videoGenerationTaskRepository: VideoGenerationTaskRepository,
    @Inject(VIDEO_GENERATION_PROVIDER)
    private readonly provider: IVideoGenerationProvider,
    private readonly uploadService: UploadService,
  ) {
    super();
  }

  async process(job: Job<VideoGenerationFetchJobData>): Promise<void> {
    if (job.name !== EnumQueue.VIDEO_GENERATION_FETCH) {
      return;
    }

    const { taskId } = job.data;

    const task = await this.videoGenerationTaskRepository.findOne({
      where: { id: taskId, status: VideoGenerationStatus.FETCHING },
    });

    if (!task) {
      return;
    }

    if (!task.providerTaskId) {
      await this.videoGenerationTaskRepository.update(taskId, {
        status: VideoGenerationStatus.FAILED,
        errorMessage: 'Missing providerTaskId for fetch',
      });
      return;
    }

    const result = await this.provider.getTaskStatus(task.providerTaskId);
    const providerStatus = result.status;

    if (
      providerStatus === VideoGenerationStatus.PROCESSING ||
      providerStatus === VideoGenerationStatus.PENDING
    ) {
      await this.videoGenerationTaskRepository.update(taskId, {
        status: VideoGenerationStatus.PROCESSING,
        outputJson: null,
      });
      return;
    }

    const updates: Partial<VideoGenerationTaskEntity> = {
      status: providerStatus,
      outputJson: result.output ?? null,
    };

    if (providerStatus === VideoGenerationStatus.COMPLETED && result.videoUrl) {
      let finalVideoUrl = result.videoUrl;
      try {
        const agentId = task.agentId ?? 'system';
        const { url } = await this.uploadService.uploadFromUrl(result.videoUrl, agentId);
        finalVideoUrl = url;
      } catch (error) {
        this.logger.error(`Failed to upload video to R2: ${result.videoUrl}`, error);
      }
      updates.videoUrl = finalVideoUrl;
    }

    if (providerStatus === VideoGenerationStatus.FAILED && result.errorMessage) {
      updates.errorMessage = result.errorMessage;
    }

    await this.videoGenerationTaskRepository.update(taskId, updates);
  }
}
