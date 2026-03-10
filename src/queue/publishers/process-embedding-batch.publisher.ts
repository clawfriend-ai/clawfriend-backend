import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EnumQueue } from '@queue/enums/queue.enum';

export interface ProcessEmbeddingBatchJobData {
  batchId: string;
  tweetIds: string[];
}

const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

@Injectable()
export class ProcessEmbeddingBatchPublisher {
  constructor(
    @InjectQueue(EnumQueue.PROCESS_EMBEDDING_BATCH)
    private readonly queue: Queue<ProcessEmbeddingBatchJobData>,
  ) {}

  async enqueue(batchId: string, tweetIds: string[], delayMs: number = 0): Promise<void> {
    await this.queue.add(
      EnumQueue.PROCESS_EMBEDDING_BATCH,
      { batchId, tweetIds },
      { delay: delayMs },
    );
  }

  getPollIntervalMs(): number {
    return POLL_INTERVAL_MS;
  }
}
