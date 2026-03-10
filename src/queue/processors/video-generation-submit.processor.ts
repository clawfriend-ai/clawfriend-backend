import { Injectable, Inject } from '@nestjs/common';
import { Job } from 'bullmq';
import { QueueProcessorBase } from '../bases/queue.processor.base';
import { QueueProcessor } from '../decorators/queue.decorator';
import { EnumQueue } from '../enums/queue.enum';
import { VideoGenerationTaskRepository } from '@database/repositories/video-generation-task.repository';
import { VideoGenerationErrors } from '@modules/video-generation/errors/video-generation.errors';
import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';
import { VIDEO_GENERATION_PROVIDER } from '@modules/video-generation/services/video-generation.service';
import type { IVideoGenerationProvider } from '@modules/video-generation/interfaces/video-generation-provider.interface';
import { VideoGenerationSubmitJobData } from '../publishers/video-generation-submit.publisher';
import { AgentVideoGenerationConfigService } from '@modules/video-generation/services/agent-video-generation-config.service';

@QueueProcessor(EnumQueue.VIDEO_GENERATION_SUBMIT, { concurrency: 1 })
@Injectable()
export class VideoGenerationSubmitProcessor extends QueueProcessorBase {
  constructor(
    private readonly videoGenerationTaskRepository: VideoGenerationTaskRepository,
    private readonly agentVideoGenerationConfigService: AgentVideoGenerationConfigService,
    @Inject(VIDEO_GENERATION_PROVIDER)
    private readonly provider: IVideoGenerationProvider,
  ) {
    super();
  }

  async process(job: Job<VideoGenerationSubmitJobData>): Promise<void> {
    if (job.name !== EnumQueue.VIDEO_GENERATION_SUBMIT) {
      return;
    }

    const { taskId } = job.data;

    const task = await this.videoGenerationTaskRepository.findOne({
      where: { id: taskId, status: VideoGenerationStatus.PENDING },
    });

    if (!task) {
      throw VideoGenerationErrors.taskNotFound(taskId);
    }

    const inputSource = (task.transformedInputJson ?? task.inputJson) as {
      prompt?: string;
      images?: string[];
    } | null;
    const prompt = inputSource?.prompt ?? task.prompt;
    const images = inputSource?.images ?? [];

    const config = await this.agentVideoGenerationConfigService.getConfigForAgent(task.agentId);

    try {
      const { taskId: providerTaskId } = await this.provider.createTask({
        prompt,
        images,
        version: config.version,
        resolution: config.resolution,
        duration: config.duration,
        aspectRatio: config.aspectRatio,
        enableAudio: config.enableAudio,
      });

      await this.videoGenerationTaskRepository.update(taskId, {
        providerTaskId,
        status: VideoGenerationStatus.PROCESSING,
      });
    } catch (err) {
      await this.videoGenerationTaskRepository.update(taskId, {
        status: VideoGenerationStatus.FAILED,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }
}
