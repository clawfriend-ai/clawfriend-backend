import { registerAs } from '@nestjs/config';
import { IsOptional, IsString } from 'class-validator';
import { validateConfig } from '@shared/utils/validate-config';

class BullBoardEnvVariables {
  @IsString()
  @IsOptional()
  BULLBOARD_USERNAME: string;

  @IsString()
  @IsOptional()
  BULLBOARD_PASSWORD: string;
}

const bullboardConfig = registerAs('bullboard', () => {
  validateConfig(process.env, BullBoardEnvVariables);

  return {
    username: process.env.BULLBOARD_USERNAME || 'admin',
    password: process.env.BULLBOARD_PASSWORD || 'admin123',
  };
});

export { bullboardConfig };
