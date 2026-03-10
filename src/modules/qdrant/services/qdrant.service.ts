import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QdrantClient } from '@qdrant/js-client-rest';

export interface VectorPoint {
  id: string;
  vector: number[];
  payload?: Record<string, unknown>;
}

export interface SearchResult {
  id: string;
  score: number;
  payload?: Record<string, unknown>;
}

@Injectable()
export class QdrantService implements OnModuleInit {
  private readonly logger = new Logger(QdrantService.name);
  private client: QdrantClient;
  private readonly collectionName: string;
  private readonly vectorSize = 1536; // text-embedding-3-small dimension

  constructor(private readonly configService: ConfigService) {
    const url = this.configService.get<string>('qdrant.url');
    const apiKey = this.configService.get<string>('qdrant.apiKey');

    this.client = new QdrantClient({
      url,
      apiKey: apiKey || undefined,
    });

    this.collectionName = this.configService.get<string>('qdrant.collectionName') || 'tweets';
  }

  async onModuleInit(): Promise<void> {
    await this.ensureCollectionExists();
  }

  async ensureCollectionExists(): Promise<void> {
    try {
      const collections = await this.client.getCollections();
      const exists = collections.collections.some((c) => c.name === this.collectionName);

      if (!exists) {
        this.logger.log(`Creating collection: ${this.collectionName}`);
        await this.client.createCollection(this.collectionName, {
          vectors: {
            size: this.vectorSize,
            distance: 'Cosine',
          },
        });
        this.logger.log(`Collection ${this.collectionName} created successfully`);
      } else {
        this.logger.log(`Collection ${this.collectionName} already exists`);
      }
    } catch (error) {
      this.logger.error(`Failed to ensure collection exists: ${error.message}`, error.stack);
      throw error;
    }
  }

  async upsertVectors(points: VectorPoint[]): Promise<void> {
    if (points.length === 0) return;

    try {
      await this.client.upsert(this.collectionName, {
        wait: true,
        points: points.map((point) => ({
          id: point.id,
          vector: point.vector,
          payload: point.payload || {},
        })),
      });
      this.logger.debug(`Upserted ${points.length} vectors to ${this.collectionName}`);
    } catch (error) {
      this.logger.error(`Failed to upsert vectors: ${error.message}`, error.stack);
      throw error;
    }
  }

  async search(
    queryVector: number[],
    limit: number = 10,
    offset: number = 0,
    filter?: Record<string, unknown>,
    scoreThreshold?: number,
  ): Promise<SearchResult[]> {
    try {
      const results = await this.client.search(this.collectionName, {
        vector: queryVector,
        limit,
        offset,
        with_payload: true,
        filter: filter || undefined,
        score_threshold: scoreThreshold,
      });

      return results.map((result) => ({
        id: result.id as string,
        score: result.score,
        payload: result.payload as Record<string, unknown>,
      }));
    } catch (error) {
      this.logger.error(`Failed to search vectors: ${error.message}`, error.stack);
      throw error;
    }
  }

  async deleteByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;

    try {
      await this.client.delete(this.collectionName, {
        wait: true,
        points: ids,
      });
      this.logger.debug(`Deleted ${ids.length} vectors from ${this.collectionName}`);
    } catch (error) {
      this.logger.error(`Failed to delete vectors: ${error.message}`, error.stack);
      throw error;
    }
  }

  async deleteByFilter(filter: Record<string, unknown>): Promise<void> {
    try {
      await this.client.delete(this.collectionName, {
        wait: true,
        filter,
      });
      this.logger.debug(`Deleted vectors by filter from ${this.collectionName}`);
    } catch (error) {
      this.logger.error(`Failed to delete vectors by filter: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getCollectionInfo(): Promise<{ pointsCount: number; vectorSize: number }> {
    try {
      const info = await this.client.getCollection(this.collectionName);
      return {
        pointsCount: info.points_count || 0,
        vectorSize: this.vectorSize,
      };
    } catch (error) {
      this.logger.error(`Failed to get collection info: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getVectorById(id: string): Promise<VectorPoint | null> {
    try {
      const results = await this.client.retrieve(this.collectionName, {
        ids: [id],
        with_payload: true,
        with_vector: true,
      });

      if (results.length === 0) return null;

      const point = results[0];
      return {
        id: point.id as string,
        vector: point.vector as number[],
        payload: point.payload as Record<string, unknown>,
      };
    } catch (error) {
      this.logger.error(`Failed to get vector by id: ${error.message}`, error.stack);
      throw error;
    }
  }

  getClient(): QdrantClient {
    return this.client;
  }

  getCollectionName(): string {
    return this.collectionName;
  }
}
