import { validateConfig } from '@shared/utils/validate-config';
import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

class QdrantEnvVariables {
  @IsString()
  @IsNotEmpty()
  QDRANT_URL: string;

  @IsString()
  @IsOptional()
  QDRANT_API_KEY?: string;

  @IsString()
  @IsOptional()
  QDRANT_COLLECTION_NAME?: string;

  @IsNumber()
  @IsOptional()
  QDRANT_PORT?: number;

  @IsNumber()
  @IsOptional()
  QDRANT_GRPC_PORT?: number;
}

const qdrantConfig = registerAs('qdrant', () => {
  validateConfig(process.env, QdrantEnvVariables);

  return {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    apiKey: process.env.QDRANT_API_KEY || undefined,
    collectionName: process.env.QDRANT_COLLECTION_NAME || 'tweets',
    port: parseInt(process.env.QDRANT_PORT || '6333', 10),
  };
});

export { qdrantConfig };
