import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EnumQueue } from '@queue/enums/queue.enum';

export interface VideoGenerationFetchJobData {
  taskId: string;
}

@Injectable()
export class VideoGenerationFetchPublisher {
  constructor(
    @InjectQueue(EnumQueue.VIDEO_GENERATION_FETCH)
    private readonly videoGenerationFetchQueue: Queue<VideoGenerationFetchJobData>,
  ) {}

  async enqueueVideoGenerationFetch(data: VideoGenerationFetchJobData): Promise<void> {
    await this.videoGenerationFetchQueue.add(EnumQueue.VIDEO_GENERATION_FETCH, data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 10000,
      },
    });
  }
}
