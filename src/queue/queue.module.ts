import { Module } from '@nestjs/common';
import { LaunchTaskPublisher } from './publishers/launch-task.publisher';
import { ProcessEmbeddingBatchPublisher } from './publishers/process-embedding-batch.publisher';
import { VideoGenerationSubmitPublisher } from './publishers/video-generation-submit.publisher';
import { VideoGenerationFetchPublisher } from './publishers/video-generation-fetch.publisher';

/**
 * Module for managing queue publishers
 * Provides publishers for queue operations
 * Note: Processors are registered in bootstrap/consumers/app.module.ts
 */
@Module({
  providers: [
    LaunchTaskPublisher,
    ProcessEmbeddingBatchPublisher,
    VideoGenerationSubmitPublisher,
    VideoGenerationFetchPublisher,
  ],
  exports: [
    LaunchTaskPublisher,
    ProcessEmbeddingBatchPublisher,
    VideoGenerationSubmitPublisher,
    VideoGenerationFetchPublisher,
  ],
})
export class QueueModule {}
