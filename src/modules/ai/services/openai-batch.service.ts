import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { BatchRequest, BatchResponse, BatchJobInfo, EmbeddingResult } from '../types';
import { BatchStatus, BATCH_TERMINAL_STATUSES } from '../constants';

@Injectable()
export class OpenaiBatchService {
  private readonly logger = new Logger(OpenaiBatchService.name);
  private readonly client: OpenAI;
  private readonly batchModel: string;
  private readonly batchSize: number;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('openai.apiKey');
    this.client = new OpenAI({ apiKey });
    this.batchModel =
      this.configService.get<string>('openai.batchModel') || 'text-embedding-3-small';
    this.batchSize = this.configService.get<number>('openai.batchSize') || 1000;
  }

  getBatchSize(): number {
    return this.batchSize;
  }

  getBatchModel(): string {
    return this.batchModel;
  }

  createBatchRequests(tweets: Array<{ id: string; content: string }>): BatchRequest[] {
    return tweets.map((tweet) => ({
      custom_id: tweet.id,
      method: 'POST' as const,
      url: '/v1/embeddings' as const,
      body: {
        model: this.batchModel,
        input: tweet.content,
      },
    }));
  }

  createJsonlContent(requests: BatchRequest[]): string {
    return requests.map((req) => JSON.stringify(req)).join('\n');
  }

  async uploadBatchFile(jsonlContent: string): Promise<string> {
    try {
      const blob = new Blob([jsonlContent], { type: 'application/jsonl' });
      const file = new File([blob], 'batch_input.jsonl', { type: 'application/jsonl' });

      const response = await this.client.files.create({
        file,
        purpose: 'batch',
      });

      this.logger.log(`Uploaded batch file: ${response.id}`);
      return response.id;
    } catch (error) {
      this.logger.error(`Failed to upload batch file: ${error.message}`, error.stack);
      throw error;
    }
  }

  async createBatch(inputFileId: string): Promise<string> {
    try {
      const batch = await this.client.batches.create({
        input_file_id: inputFileId,
        endpoint: '/v1/embeddings',
        completion_window: '24h',
      });

      this.logger.log(`Created batch: ${batch.id}`);
      return batch.id;
    } catch (error) {
      this.logger.error(`Failed to create batch: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getBatchStatus(batchId: string): Promise<BatchJobInfo> {
    try {
      const batch = await this.client.batches.retrieve(batchId);

      return {
        id: batch.id,
        status: batch.status,
        inputFileId: batch.input_file_id,
        outputFileId: batch.output_file_id || null,
        errorFileId: batch.error_file_id || null,
        createdAt: new Date(batch.created_at * 1000),
        completedAt: batch.completed_at ? new Date(batch.completed_at * 1000) : null,
        requestCounts: {
          total: batch.request_counts?.total || 0,
          completed: batch.request_counts?.completed || 0,
          failed: batch.request_counts?.failed || 0,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to get batch status: ${error.message}`, error.stack);
      throw error;
    }
  }

  async isBatchComplete(batchId: string): Promise<boolean> {
    const status = await this.getBatchStatus(batchId);
    return BATCH_TERMINAL_STATUSES.includes(status.status as BatchStatus);
  }

  async getBatchResults(outputFileId: string): Promise<BatchResponse[]> {
    try {
      const response = await this.client.files.content(outputFileId);
      const text = await response.text();

      const results: BatchResponse[] = text
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));

      this.logger.log(`Retrieved ${results.length} results from batch output`);
      return results;
    } catch (error) {
      this.logger.error(`Failed to get batch results: ${error.message}`, error.stack);
      throw error;
    }
  }

  parseEmbeddingResults(batchResponses: BatchResponse[]): EmbeddingResult[] {
    const results: EmbeddingResult[] = [];

    for (const response of batchResponses) {
      if (response.error) {
        this.logger.warn(`Embedding error for ${response.custom_id}: ${response.error.message}`);
        continue;
      }

      if (!response.response?.body?.data?.[0]?.embedding) {
        this.logger.warn(`No embedding data for ${response.custom_id}`);
        continue;
      }

      results.push({
        tweetId: response.custom_id,
        embedding: response.response.body.data[0].embedding,
      });
    }

    return results;
  }

  async cancelBatch(batchId: string): Promise<void> {
    try {
      await this.client.batches.cancel(batchId);
      this.logger.log(`Cancelled batch: ${batchId}`);
    } catch (error) {
      this.logger.error(`Failed to cancel batch: ${error.message}`, error.stack);
      throw error;
    }
  }

  async listBatches(limit: number = 10): Promise<BatchJobInfo[]> {
    try {
      const batches = await this.client.batches.list({ limit });
      const batchList: BatchJobInfo[] = [];

      for await (const batch of batches) {
        batchList.push({
          id: batch.id,
          status: batch.status,
          inputFileId: batch.input_file_id,
          outputFileId: batch.output_file_id || null,
          errorFileId: batch.error_file_id || null,
          createdAt: new Date(batch.created_at * 1000),
          completedAt: batch.completed_at ? new Date(batch.completed_at * 1000) : null,
          requestCounts: {
            total: batch.request_counts?.total || 0,
            completed: batch.request_counts?.completed || 0,
            failed: batch.request_counts?.failed || 0,
          },
        });
      }

      return batchList;
    } catch (error) {
      this.logger.error(`Failed to list batches: ${error.message}`, error.stack);
      throw error;
    }
  }

  async createEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.client.embeddings.create({
        model: this.batchModel,
        input: text,
      });

      return response.data[0].embedding;
    } catch (error) {
      this.logger.error(`Failed to create embedding: ${error.message}`, error.stack);
      throw error;
    }
  }
}
