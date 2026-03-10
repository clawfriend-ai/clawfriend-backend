import { Injectable, Logger } from '@nestjs/common';
import { OpenaiBatchService } from './openai-batch.service';
import { QdrantService, VectorPoint, SearchResult } from '@modules/qdrant';
import { EmbeddingResult, BatchMetadata } from '../types';
import { CacheService } from '@shared/cache/redis-cache/cache.service';

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);

  constructor(
    private readonly openaiBatchService: OpenaiBatchService,
    private readonly qdrantService: QdrantService,
    private readonly cacheService: CacheService,
  ) {}

  async embedText(text: string): Promise<number[]> {
    return this.openaiBatchService.createEmbedding(text);
  }

  async embedTexts(texts: Array<{ id: string; content: string }>): Promise<EmbeddingResult[]> {
    if (texts.length === 0) return [];

    if (texts.length === 1) {
      const embedding = await this.embedText(texts[0].content);
      return [{ tweetId: texts[0].id, embedding }];
    }

    // For batch processing, create batch requests
    const requests = this.openaiBatchService.createBatchRequests(texts);
    const jsonlContent = this.openaiBatchService.createJsonlContent(requests);
    const fileId = await this.openaiBatchService.uploadBatchFile(jsonlContent);
    const batchId = await this.openaiBatchService.createBatch(fileId);

    // Store batch metadata for later processing
    await this.storeBatchMetadata({
      batchId,
      tweetIds: texts.map((t) => t.id),
      status: 'pending',
      createdAt: new Date(),
    });

    this.logger.log(`Created batch ${batchId} for ${texts.length} texts`);

    return [];
  }

  async storeBatchMetadata(metadata: BatchMetadata): Promise<void> {
    const key = `embedding:batch:${metadata.batchId}`;
    await this.cacheService.set(key, JSON.stringify(metadata), 86400 * 7); // 7 days TTL
  }

  async getBatchMetadata(batchId: string): Promise<BatchMetadata | null> {
    const key = `embedding:batch:${batchId}`;
    const data = await this.cacheService.get<string>(key);
    if (!data) return null;
    return JSON.parse(data);
  }

  async updateBatchMetadata(batchId: string, updates: Partial<BatchMetadata>): Promise<void> {
    const metadata = await this.getBatchMetadata(batchId);
    if (!metadata) return;

    const updated = { ...metadata, ...updates };
    await this.storeBatchMetadata(updated);
  }

  async getPendingBatchIds(): Promise<string[]> {
    const pattern = 'embedding:batch:*';
    const keys = await this.cacheService.keys(pattern);
    const pendingBatches: string[] = [];

    for (const key of keys) {
      const data = await this.cacheService.get<string>(key);
      if (data) {
        const metadata: BatchMetadata = JSON.parse(data);
        if (metadata.status === 'pending' || metadata.status === 'processing') {
          pendingBatches.push(metadata.batchId);
        }
      }
    }

    return pendingBatches;
  }

  async saveEmbeddingsToQdrant(results: EmbeddingResult[]): Promise<void> {
    if (results.length === 0) return;

    const points: VectorPoint[] = results.map((result) => ({
      id: result.tweetId,
      vector: result.embedding,
      payload: {
        tweetId: result.tweetId,
        embeddedAt: new Date().toISOString(),
      },
    }));

    await this.qdrantService.upsertVectors(points);
    this.logger.log(`Saved ${results.length} embeddings to Qdrant`);
  }

  async searchSimilar(
    query: string,
    limit: number = 10,
    offset: number = 0,
    scoreThreshold?: number,
  ): Promise<SearchResult[]> {
    const queryEmbedding = await this.embedText(query);
    return this.qdrantService.search(queryEmbedding, limit, offset, undefined, scoreThreshold);
  }

  async deleteEmbedding(tweetId: string): Promise<void> {
    await this.qdrantService.deleteByIds([tweetId]);
  }

  async deleteEmbeddings(tweetIds: string[]): Promise<void> {
    await this.qdrantService.deleteByIds(tweetIds);
  }
}
