import { Module } from '@nestjs/common';
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';

/**
 * WebSocket Module
 * Manages all WebSocket gateways with different namespaces
 * - /agents: Real-time agent updates
 * - /tweets: Real-time tweet updates
 */
const gateways = [];

@Module({
  imports: [RedisCacheModule],
  providers: [...gateways],
  exports: [...gateways],
})
export class WebSocketModule {}
