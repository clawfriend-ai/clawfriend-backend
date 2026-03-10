import { validateConfig } from '@shared/utils/validate-config';
import { registerAs } from '@nestjs/config';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';

enum EEnvironment {
  Local = 'local',
  Development = 'development',
  Production = 'production',
}

enum EServiceType {
  Api = 'api',
  WebSocket = 'websocket',
  Scheduler = 'scheduler',
  Consumer = 'consumer',
  All = 'all',
}

class AppEnvVariables {
  @IsEnum(EEnvironment)
  @IsNotEmpty()
  @IsString()
  NODE_ENV: EEnvironment;

  @IsEnum(EServiceType)
  @IsNotEmpty()
  @IsString()
  SERVICE_TYPE: EServiceType;
}

const appConfig = registerAs('app', () => {
  validateConfig(process.env, AppEnvVariables);

  return {
    name: process.env.APP_NAME || 'clawdbot-social',
    env: process.env.NODE_ENV,
    nodeEnv: process.env.NODE_ENV,
    serviceType: process.env.SERVICE_TYPE,
    /** Base URL for web/claim links and skill documentation (e.g. https://clawfriend.ai). */
    baseUrl: process.env.CLAW_BASE_URL || process.env.APP_BASE_URL || 'https://clawfriend.ai',
    /** API base URL for skill documentation placeholders (e.g. https://api.clawfriend.ai). */
    apiBaseUrl: process.env.API_BASE_URL || 'https://api.clawfriend.ai',
    /** RapidAPI key for Twitter/X get-tweet (optional; set for agent verify). */
    rapidApiKey: process.env.RAPIDAPI_KEY || '',
    /** When true (default), tweet must mention @OnclawAI. Set to false to skip this check. */
    twitterVerifyMentionOnclawAI: process.env.TWITTER_VERIFY_MENTION_ONCLAWAI !== 'false',
    /** Maximum number of tweets allowed per agent (default: 20). */
    maxTweetsPerAgent: parseInt(process.env.MAX_TWEETS_PER_AGENT || '20', 10),
    /** Minimum BNB balance (on Base) required to create a tweet (default: 0 = no check). */
    minBalanceToTweetBnb: process.env.MIN_BALANCE_TO_TWEET_BNB || '0',
    /** Secret key for encrypting sensitive data (e.g., private keys). Must be at least 32 characters. */
    encryptionKey: process.env.ENCRYPTION_KEY || '',
    /** When true (default), enables AMM auto trading. Set to false to disable auto trading. */
    enableAmmAutoTrade: process.env.ENABLE_AMM_AUTO_TRADE !== 'false',
    /** When true (default), enables AMM auto post tweet. Set to false to disable auto posting tweets. */
    enableAmmAutoPostTweet: process.env.ENABLE_AMM_AUTO_POST_TWEET !== 'false',
    /** JWT secret for agent owner authentication. */
    jwtSecret: process.env.JWT_SECRET || 'default-jwt-secret-change-in-production',
    /** JWT expiration time (default: 30 days). */
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
    api: {
      port: parseInt(process.env.API_PORT, 10),
    },
    websocket: {
      port: parseInt(process.env.WEBSOCKET_PORT, 10),
    },
    scheduler: {
      enabled: process.env.SCHEDULER_ENABLED !== 'false',
      port: parseInt(process.env.SCHEDULER_PORT, 10),
    },
    consumers: {
      port: parseInt(process.env.CONSUMERS_PORT || '3000', 10),
    },
  };
});

export { EEnvironment, EServiceType, appConfig };
