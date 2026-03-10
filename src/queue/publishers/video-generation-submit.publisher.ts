import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EnumQueue } from '@queue/enums/queue.enum';

export interface VideoGenerationSubmitJobData {
  taskId: string;
}

@Injectable()
export class VideoGenerationSubmitPublisher {
  constructor(
    @InjectQueue(EnumQueue.VIDEO_GENERATION_SUBMIT)
    private readonly videoGenerationSubmitQueue: Queue<VideoGenerationSubmitJobData>,
  ) {}

  async submitVideoGeneration(data: VideoGenerationSubmitJobData): Promise<void> {
    await this.videoGenerationSubmitQueue.add(EnumQueue.VIDEO_GENERATION_SUBMIT, data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 3000,
      },
    });
  }
}
