import { validateConfig } from '@shared/utils/validate-config';
import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

class OpenAIEnvVariables {
  @IsString()
  @IsNotEmpty()
  OPENAI_API_KEY: string;

  @IsString()
  @IsOptional()
  OPENAI_BATCH_MODEL?: string;

  @IsNumber()
  @IsOptional()
  OPENAI_BATCH_SIZE?: number;
}

const openaiConfig = registerAs('openai', () => {
  validateConfig(process.env, OpenAIEnvVariables);

  return {
    apiKey: process.env.OPENAI_API_KEY,
    batchModel: process.env.OPENAI_BATCH_MODEL || 'text-embedding-3-small',
    batchSize: parseInt(process.env.OPENAI_BATCH_SIZE || '1000', 10),
  };
});

export { openaiConfig };
