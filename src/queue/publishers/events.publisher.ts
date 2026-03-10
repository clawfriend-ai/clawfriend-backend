import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EnumQueue } from '@queue/enums/queue.enum';

export interface EventsJobData {
  eventType: string;
  transactionHash: string;
  blockNumber: number;
  blockTimestamp: number;
  contractAddress: string;
  data: Record<string, any>;
}

/**
 * Publisher service for blockchain events jobs
 * Publishes jobs to the events queue from blockchain sync service
 */
@Injectable()
export class EventsPublisher {
  constructor(
    @InjectQueue(EnumQueue.EVENTS)
    private readonly eventsQueue: Queue<EventsJobData>,
  ) {}

  /**
   * Enqueue blockchain event job
   * @param data - Job data containing blockchain event information
   */
  async enqueueEvent(data: EventsJobData): Promise<void> {
    await this.eventsQueue.add(EnumQueue.EVENTS, data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 3000,
      },
    });
  }

  /**
   * Enqueue multiple blockchain events in batch
   * @param events - Array of event data
   */
  async enqueueEvents(events: EventsJobData[]): Promise<void> {
    const jobs = events.map((event) => ({
      name: EnumQueue.EVENTS,
      data: event,
      opts: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 3000,
        },
      },
    }));

    await this.eventsQueue.addBulk(jobs);
  }
}
