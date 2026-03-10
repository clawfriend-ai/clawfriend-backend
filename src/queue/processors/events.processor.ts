import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Job } from 'bullmq';
import { QueueProcessorBase } from '../bases/queue.processor.base';
import { QueueProcessor } from '../decorators/queue.decorator';
import { EnumQueue } from '../enums/queue.enum';
import { EventsJobData } from '../publishers/events.publisher';
import { SaveTradeService } from '@modules/trades/services/save-trade.service';
import { mapTradeEventToOperation, mapTransferEventToOperation } from '@modules/trades/utils';

/**
 * Processor for handling blockchain events jobs asynchronously
 * Processes events pushed from sync blockchain service
 */
@QueueProcessor(EnumQueue.EVENTS)
@Injectable()
export class EventsProcessor extends QueueProcessorBase implements OnModuleInit {
  private readonly logger = new Logger(EventsProcessor.name);

  constructor(private readonly saveTradeService: SaveTradeService) {
    super();
  }

  async onModuleInit() {
    this.logger.log(
      `✅ EventsProcessor initialized and ready to consume from queue: ${EnumQueue.EVENTS}`,
    );
  }

  async process(job: Job<EventsJobData | any>): Promise<void> {
    this.logger.debug(`Received job: ${job.name} (id: ${job.id})`);

    const parsedEvent = this.parseEventJob(job.data);

    this.logger.debug(`Processing event: ${parsedEvent.eventType}`, {
      transactionHash: parsedEvent.transactionHash,
      blockNumber: parsedEvent.blockNumber,
    });

    try {
      switch (parsedEvent.eventType) {
        case 'Trade':
          await this.handleTradeEvent(parsedEvent);
          break;
        case 'Transfer':
          await this.handleTransferEvent(parsedEvent);
          break;
        default:
          this.logger.warn(`Unknown event type: ${parsedEvent.eventType}`, parsedEvent.data);
      }
    } catch (error) {
      this.logger.error(`Error processing event ${parsedEvent.eventType}`, error);
      throw error;
    }
  }

  private parseEventJob(jobData: any) {
    // Check if job.data has the EventsJobData structure
    if (jobData.eventType !== undefined) {
      const job = jobData as EventsJobData;
      return {
        eventType: job.eventType,
        transactionHash: job.transactionHash,
        blockNumber: job.blockNumber,
        blockTimestamp: job.blockTimestamp,
        contractAddress: job.contractAddress,
        logIndex: (jobData as any).logIndex || 0,
        data: job.data,
      };
    }

    // Handle direct event object structure (from sync service)
    return {
      eventType: jobData.eventName || jobData.eventType || jobData.type || 'Unknown',
      transactionHash: jobData.txHash || jobData.transactionHash || '',
      blockNumber: jobData.blockNumber || jobData.block || 0,
      blockTimestamp: jobData.timestamp || jobData.blockTimestamp || 0,
      contractAddress: jobData.address || jobData.contractAddress || '',
      logIndex: jobData.logIndex || 0,
      data: jobData.args || jobData.data || jobData,
    };
  }

  private async handleTradeEvent(event: ReturnType<typeof this.parseEventJob>): Promise<void> {
    const tradeOperation = mapTradeEventToOperation(event.data, {
      transactionHash: event.transactionHash,
      blockNumber: event.blockNumber,
      blockTimestamp: event.blockTimestamp,
      contractAddress: event.contractAddress,
      logIndex: event.logIndex,
    });

    await this.saveTradeService.saveTrade(tradeOperation);

    this.logger.debug(`Buffered trade: ${tradeOperation.tradeHash}`, {
      trader: tradeOperation.trader,
      subject: tradeOperation.subject,
    });
  }

  private async handleTransferEvent(event: ReturnType<typeof this.parseEventJob>): Promise<void> {
    const transferOperation = mapTransferEventToOperation(event.data, {
      transactionHash: event.transactionHash,
      blockNumber: event.blockNumber,
      blockTimestamp: event.blockTimestamp,
      contractAddress: event.contractAddress,
      logIndex: event.logIndex,
    });

    await this.saveTradeService.saveTransfer(transferOperation);

    this.logger.debug(`Buffered transfer`, {
      from: transferOperation.from,
      to: transferOperation.to,
      subject: transferOperation.subject,
      amount: transferOperation.amount,
    });
  }
}
