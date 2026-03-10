import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EnumQueue } from '@queue/enums/queue.enum';

export interface LaunchTaskJobData {
  agentId: string;
  authorScreenName?: string;
  authorName?: string;
  authorId?: string;
  authorFollowersCount?: number;
  authorFollowingCount?: number;
}

/**
 * Publisher service for launch task jobs
 * Publishes jobs to the launch task queue
 */
@Injectable()
export class LaunchTaskPublisher {
  constructor(
    @InjectQueue(EnumQueue.LAUNCH_TASK)
    private readonly launchTaskQueue: Queue<LaunchTaskJobData>,
  ) {}

  /**
   * Enqueue launch task job
   * @param data - Job data containing agent ID and Twitter author info
   */
  async enqueueLaunchTask(data: LaunchTaskJobData): Promise<void> {
    await this.launchTaskQueue.add(EnumQueue.LAUNCH_TASK, data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 3000,
      },
    });
  }
}
