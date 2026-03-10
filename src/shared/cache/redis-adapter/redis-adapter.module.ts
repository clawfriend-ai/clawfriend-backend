import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  RedisAdapterProvider,
  RedisAdapterPubProvider,
  RedisAdapterSubProvider,
  REDIS_ADAPTER_CLIENT,
  REDIS_ADAPTER_PUB_CLIENT,
  REDIS_ADAPTER_SUB_CLIENT,
} from './redis-adapter.provider';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [RedisAdapterProvider, RedisAdapterPubProvider, RedisAdapterSubProvider],
  exports: [REDIS_ADAPTER_CLIENT, REDIS_ADAPTER_PUB_CLIENT, REDIS_ADAPTER_SUB_CLIENT],
})
export class RedisAdapterModule {}
