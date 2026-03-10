import { registerAs } from '@nestjs/config';

const piapiConfig = registerAs('piapi', () => {
  return {
    apiKey: process.env.PIAPI_API_KEY || '',
    baseUrl: process.env.PIAPI_BASE_URL || 'https://api.piapi.ai',
    defaultMaxVideosPerAgent: parseInt(process.env.VIDEO_GENERATION_MAX_PER_AGENT || '3', 10),
  };
});

export { piapiConfig };
