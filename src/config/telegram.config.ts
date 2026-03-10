import { validateConfig } from '@shared/utils/validate-config';
import { registerAs } from '@nestjs/config';
import { IsString, IsOptional, IsBoolean } from 'class-validator';

class TelegramEnvVariables {
  @IsBoolean()
  @IsOptional()
  TELEGRAM_MONITOR_ENABLED: boolean;

  @IsString()
  @IsOptional()
  TELEGRAM_MONITOR_BOT_TOKEN?: string;

  @IsString()
  @IsOptional()
  TELEGRAM_MONITOR_CHANNEL_ID?: string;
}

const telegramConfig = registerAs('telegram', () => {
  validateConfig(process.env, TelegramEnvVariables);

  const monitorEnabled = process.env.TELEGRAM_MONITOR_ENABLED === 'true';
  const monitorBotToken = process.env.TELEGRAM_MONITOR_BOT_TOKEN;
  const monitorChannelId = process.env.TELEGRAM_MONITOR_CHANNEL_ID;

  return {
    monitor: {
      enabled: monitorEnabled,
      botToken: monitorBotToken,
      channelId: monitorChannelId,
    },
  };
});

export { telegramConfig };
