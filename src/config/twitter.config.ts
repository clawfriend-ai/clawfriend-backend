import { registerAs } from '@nestjs/config';

export interface TwitterConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
  localCallbackUrl: string;
}

const twitterConfig = registerAs('twitter', (): TwitterConfig => {
  const nodeEnv = process.env.NODE_ENV;
  const isLocal = nodeEnv === 'local';

  return {
    clientId: process.env.TWITTER_CLIENT_ID || '',
    clientSecret: process.env.TWITTER_CLIENT_SECRET || '',
    callbackUrl:
      process.env.TWITTER_CALLBACK_URL ||
      (isLocal
        ? 'http://localhost:3000/v1/auth/twitter/callback'
        : 'https://your-production-domain.com/v1/auth/twitter/callback'),
    localCallbackUrl:
      process.env.TWITTER_LOCAL_CALLBACK_URL || 'http://localhost:3000/v1/auth/twitter/callback',
  };
});

export { twitterConfig };
