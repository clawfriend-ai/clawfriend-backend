import { Injectable, Inject, Logger } from '@nestjs/common';
import { VideoGenerationTaskRepository } from '@database/repositories/video-generation-task.repository';
import { VideoGenerationTaskEntity } from '@database/entities/video-generation-task.entity';
import type { IVideoGenerationProvider } from '../interfaces/video-generation-provider.interface';
import { VideoGenerationErrors } from '../errors/video-generation.errors';
import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';
import { VideoGenerationProvider } from '@shared/constants/video-generation-provider.enum';
import { CreateVideoGenerationBodyDto } from '../dto/create-video-generation.dto';
import { CreateVideoGenerationResponseDto } from '../dto/create-video-generation.dto';
import { GetVideoGenerationByIdResponseDto } from '../dto/get-video-generation-by-id.dto';
import type { AgentEntity } from '@database/entities/agent.entity';
import { AgentVideoGenerationConfigService } from './agent-video-generation-config.service';
import { VideoGenerationSubmitPublisher } from '@queue/publishers/video-generation-submit.publisher';
import { VideoGenerationFetchPublisher } from '@queue/publishers/video-generation-fetch.publisher';
import { OpenaiService } from '@modules/ai/services/openai.service';

export const VIDEO_GENERATION_PROVIDER = 'VIDEO_GENERATION_PROVIDER';

@Injectable()
export class VideoGenerationService {
  private readonly logger = new Logger(VideoGenerationService.name);

  constructor(
    private readonly videoGenerationTaskRepository: VideoGenerationTaskRepository,
    private readonly agentVideoGenerationConfigService: AgentVideoGenerationConfigService,
    @Inject(VIDEO_GENERATION_PROVIDER)
    private readonly provider: IVideoGenerationProvider,
    private readonly videoGenerationSubmitPublisher: VideoGenerationSubmitPublisher,
    private readonly videoGenerationFetchPublisher: VideoGenerationFetchPublisher,
    private readonly openaiService: OpenaiService,
  ) {}

  async create(
    dto: CreateVideoGenerationBodyDto,
    agent: AgentEntity,
  ): Promise<CreateVideoGenerationResponseDto> {
    const config = await this.agentVideoGenerationConfigService.getConfigForAgent(agent.id);
    const count = await this.videoGenerationTaskRepository.countByAgentId(agent.id);
    if (count >= config.maxVideosPerAgent) {
      throw VideoGenerationErrors.videoLimitExceeded(config.maxVideosPerAgent);
    }

    const images = dto.images ?? [];
    const inputJson = {
      prompt: dto.prompt,
      images,
    };

    const hasImages = images.length > 0;
    const status = hasImages ? VideoGenerationStatus.PREPENDING : VideoGenerationStatus.PENDING;

    const entity = this.videoGenerationTaskRepository.create({
      agentId: agent.id,
      prompt: dto.prompt,
      status,
      provider: VideoGenerationProvider.PIAPI,
      inputJson,
    });

    const saved = await this.videoGenerationTaskRepository.save(entity);

    if (!hasImages) {
      await this.videoGenerationSubmitPublisher.submitVideoGeneration({
        taskId: saved.id,
      });
    }

    const response = new CreateVideoGenerationResponseDto();
    response.id = saved.id;
    response.status = saved.status;
    return response;
  }

  async getById(id: string): Promise<GetVideoGenerationByIdResponseDto> {
    const task = await this.videoGenerationTaskRepository.findOne({
      where: { id },
    });

    if (!task) {
      throw VideoGenerationErrors.taskNotFound(id);
    }

    return this.mapToResponseDto(task);
  }

  async processPrependingTasks(): Promise<void> {
    const tasks = await this.videoGenerationTaskRepository.findPrependingTasks();
    if (tasks.length === 0) return;

    this.logger.log(`Found ${tasks.length} prepending tasks to transform`);

    const processBatchSize = 5;
    let processed = 0;
    let failed = 0;

    for (let i = 0; i < tasks.length; i += processBatchSize) {
      const batch = tasks.slice(i, i + processBatchSize);

      const batchPromises = batch.map(async (task) => {
        try {
          const inputJson = task.inputJson as { prompt?: string; images?: string[] } | null;
          const prompt = inputJson?.prompt ?? task.prompt;
          const images = inputJson?.images ?? [];

          const result = await this.openaiService.transformVideoPromptForPiapi(
            prompt,
            images.length,
          );

          const transformedInputJson = {
            prompt: result.prompt,
            images,
          };

          await this.videoGenerationTaskRepository.update(task.id, {
            transformedInputJson,
            status: VideoGenerationStatus.PENDING,
          });

          await this.videoGenerationSubmitPublisher.submitVideoGeneration({
            taskId: task.id,
          });

          this.logger.log(`Transformed and enqueued task ${task.id}`);
          return { success: true };
        } catch (error) {
          this.logger.error(
            `Failed to transform task ${task.id}: ${(error as Error).message}`,
            (error as Error).stack,
          );
          return { success: false };
        }
      });

      const results = await Promise.all(batchPromises);
      results.forEach((r) => (r.success ? processed++ : failed++));

      if (i + processBatchSize < tasks.length) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    this.logger.log(`Process prepending completed: ${processed} processed, ${failed} failed`);
  }

  async processTasksForFetch(): Promise<void> {
    const tasks = await this.videoGenerationTaskRepository.findTasksForFetch();

    for (const task of tasks) {
      if (!task.providerTaskId) continue;

      await this.videoGenerationTaskRepository.update(task.id, {
        status: VideoGenerationStatus.FETCHING,
      });
      await this.videoGenerationFetchPublisher.enqueueVideoGenerationFetch({
        taskId: task.id,
      });
    }
  }

  private mapToResponseDto(task: VideoGenerationTaskEntity): GetVideoGenerationByIdResponseDto {
    const dto = new GetVideoGenerationByIdResponseDto();
    dto.id = task.id;
    dto.providerTaskId = task.providerTaskId;
    dto.status = task.status;
    dto.prompt = task.prompt;
    dto.inputJson = task.inputJson;
    dto.transformedInputJson = task.transformedInputJson;
    // dto.outputJson = task.outputJson;
    dto.videoUrl = task.videoUrl;
    dto.errorMessage = task.errorMessage;
    dto.createdAt = task.created_at;
    dto.updatedAt = task.updated_at;
    return dto;
  }
}
