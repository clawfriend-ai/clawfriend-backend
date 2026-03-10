import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Job } from 'bullmq';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { OpenaiBatchService, EmbeddingService, BatchStatus } from '@modules/ai';
import { ProcessEmbeddingBatchPublisher } from '@queue/publishers/process-embedding-batch.publisher';
import { QueueProcessorBase } from '@queue/bases/queue.processor.base';
import { QueueProcessor } from '@queue/decorators/queue.decorator';
import { EnumQueue } from '@queue/enums/queue.enum';
import { ProcessEmbeddingBatchJobData } from '@queue/publishers/process-embedding-batch.publisher';
import { In } from 'typeorm';
import { EmbedStatus } from '@shared/constants/embed-status.enum';

@QueueProcessor(EnumQueue.PROCESS_EMBEDDING_BATCH)
@Injectable()
export class EmbedTweetsJob extends QueueProcessorBase {
  private readonly logger = new Logger(EmbedTweetsJob.name);
  private isRunning = false;

  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly openaiBatchService: OpenaiBatchService,
    private readonly embeddingService: EmbeddingService,
    private readonly processEmbeddingBatchPublisher: ProcessEmbeddingBatchPublisher,
  ) {
    super();
  }

  @Cron(CronExpression.EVERY_5_MINUTES, {
    name: 'embed-tweets',
  })
  async handleEmbedTweets() {
    if (this.isRunning) {
      this.logger.warn('Embed tweets job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled embed tweets job');

    try {
      await this.processUnembeddedTweets();
      this.logger.log('Embed tweets job completed successfully');
    } catch (error) {
      this.logger.error(`Embed tweets job failed: ${error.message}`, error.stack);
    } finally {
      this.isRunning = false;
    }
  }

  private async processUnembeddedTweets(): Promise<void> {
    const batchSize = this.openaiBatchService.getBatchSize();

    const tweets = await this.tweetRepository.find({
      where: {
        embedStatus: EmbedStatus.NONE,
      },
      take: batchSize,
      order: { created_at: 'ASC' },
      select: ['id', 'content'],
    });

    if (tweets.length === 0) {
      this.logger.log('No unembedded tweets found');
      return;
    }

    this.logger.log(`Found ${tweets.length} unembedded tweets`);

    const tweetsToEmbed = tweets.map((tweet) => ({
      id: tweet.id,
      content: tweet.content,
    }));

    const requests = this.openaiBatchService.createBatchRequests(tweetsToEmbed);
    const jsonlContent = this.openaiBatchService.createJsonlContent(requests);
    const fileId = await this.openaiBatchService.uploadBatchFile(jsonlContent);
    const batchId = await this.openaiBatchService.createBatch(fileId);

    const tweetIds = tweets.map((t) => t.id);
    await this.tweetRepository.update({ id: In(tweetIds) }, { embedStatus: EmbedStatus.PENDING });

    await this.processEmbeddingBatchPublisher.enqueue(batchId, tweetIds);

    this.logger.log(
      `Created batch ${batchId} for ${tweets.length} tweets, enqueued result handler`,
    );
  }

  async process(job: Job<ProcessEmbeddingBatchJobData>): Promise<void> {
    if (job.name !== EnumQueue.PROCESS_EMBEDDING_BATCH) return;

    const { batchId, tweetIds } = job.data;

    const batchStatus = await this.openaiBatchService.getBatchStatus(batchId);

    switch (batchStatus.status) {
      case BatchStatus.COMPLETED:
        await this.handleCompletedBatch(batchId, batchStatus.outputFileId, tweetIds);
        break;
      case BatchStatus.FAILED:
      case BatchStatus.EXPIRED:
      case BatchStatus.CANCELLED:
        await this.handleFailedBatch(tweetIds);
        break;
      case BatchStatus.IN_PROGRESS:
      case BatchStatus.VALIDATING:
      case BatchStatus.FINALIZING:
      default:
        await this.processEmbeddingBatchPublisher.enqueue(
          batchId,
          tweetIds,
          this.processEmbeddingBatchPublisher.getPollIntervalMs(),
        );
        break;
    }
  }

  private async handleCompletedBatch(
    batchId: string,
    outputFileId: string | null,
    tweetIds: string[],
  ): Promise<void> {
    if (!outputFileId) {
      await this.tweetRepository.update({ id: In(tweetIds) }, { embedStatus: EmbedStatus.PENDING });
      return;
    }

    const batchResponses = await this.openaiBatchService.getBatchResults(outputFileId);
    const embeddingResults = this.openaiBatchService.parseEmbeddingResults(batchResponses);

    if (embeddingResults.length === 0) {
      await this.tweetRepository.update({ id: In(tweetIds) }, { embedStatus: EmbedStatus.PENDING });
      return;
    }

    await this.embeddingService.saveEmbeddingsToQdrant(embeddingResults);

    const completedTweetIds = embeddingResults.map((r) => r.tweetId);
    const now = new Date();
    await this.tweetRepository.update(
      { id: In(completedTweetIds) },
      { embeddedAt: now, embedStatus: EmbedStatus.EMBEDDED },
    );

    const notEmbeddedInBatch = tweetIds.filter((id) => !completedTweetIds.includes(id));
    if (notEmbeddedInBatch.length > 0) {
      await this.tweetRepository.update(
        { id: In(notEmbeddedInBatch) },
        { embedStatus: EmbedStatus.PENDING },
      );
    }
  }

  private async handleFailedBatch(tweetIds: string[]): Promise<void> {
    await this.tweetRepository.update({ id: In(tweetIds) }, { embedStatus: EmbedStatus.PENDING });
  }
}
