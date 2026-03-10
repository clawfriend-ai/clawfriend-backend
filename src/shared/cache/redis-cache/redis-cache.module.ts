import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  RedisCacheProvider,
  REDIS_CACHE_CLIENT,
  RedisWriteBufferProvider,
  REDIS_WRITE_BUFFER_CLIENT,
} from './redis-cache.provider';
import { CacheService } from './cache.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [RedisCacheProvider, RedisWriteBufferProvider, CacheService],
  exports: [REDIS_CACHE_CLIENT, REDIS_WRITE_BUFFER_CLIENT, CacheService],
})
export class RedisCacheModule {}
