import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { qdrantConfig } from '@config/qdrant.config';
import { QdrantService } from './services/qdrant.service';

@Global()
@Module({
  imports: [ConfigModule.forFeature(qdrantConfig)],
  providers: [QdrantService],
  exports: [QdrantService],
})
export class QdrantModule {}
