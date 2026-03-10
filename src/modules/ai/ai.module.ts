import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { openaiConfig } from '@config/openai.config';
import { QdrantModule } from '@modules/qdrant';
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';
import { OpenaiBatchService } from './services/openai-batch.service';
import { EmbeddingService } from './services/embedding.service';
import { OpenaiService } from './services/openai.service';

@Global()
@Module({
  imports: [ConfigModule.forFeature(openaiConfig), QdrantModule, RedisCacheModule],
  providers: [OpenaiBatchService, EmbeddingService, OpenaiService],
  exports: [OpenaiBatchService, EmbeddingService, OpenaiService],
})
export class AiModule {}
