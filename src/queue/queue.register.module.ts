import { BullModule } from '@nestjs/bullmq';
import { DynamicModule, Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QueueConfigKey, QueueProcessorConfigKey } from './constants/queue.constant';
import { EnumQueue } from './enums/queue.enum';

/**
 * Global module for registering Bull queues with default configurations
 * Provides dynamic module registration for queue system
 */
@Global()
@Module({})
export class QueueRegisterModule {
  /**
   * Creates and configures queues with default job options
   * @returns {DynamicModule} Dynamic module with queue configuration
   */
  static forRoot(): DynamicModule {
    const queues: any[] = [
      BullModule.registerQueue({
        name: EnumQueue.LAUNCH_TASK,
        configKey: QueueConfigKey,
      }),
      BullModule.registerQueue({
        name: EnumQueue.PROCESS_EMBEDDING_BATCH,
        configKey: QueueConfigKey,
      }),
      BullModule.registerQueue({
        name: EnumQueue.EVENTS,
        configKey: QueueConfigKey,
      }),
      BullModule.registerQueue({
        name: EnumQueue.VIDEO_GENERATION_SUBMIT,
        configKey: QueueConfigKey,
      }),
      BullModule.registerQueue({
        name: EnumQueue.VIDEO_GENERATION_FETCH,
        configKey: QueueConfigKey,
      }),
    ];

    return {
      module: QueueRegisterModule,
      exports: queues,
      imports: [
        ...queues,
        BullModule.forRootAsync(QueueConfigKey, {
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => {
            const appName = configService.get<string>('app.name', 'clawdbot-social');
            const appEnv = configService.get<string>('app.env', 'development');
            const redisUrl = configService.get<string>('redis.queue.url');

            return {
              connection: {
                url: redisUrl,
                connectionName: `${appName}-${appEnv}:queue`,
              },
              prefix: configService.get<string>('redis.queue.namespace', 'Queue'),
              defaultJobOptions: {
                backoff: {
                  type: 'exponential',
                  delay: 3000,
                },
                attempts: 3,
                removeOnComplete: 20,
                removeOnFail: 50,
              },
            };
          },
        }),
        BullModule.forRootAsync(QueueProcessorConfigKey, {
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => {
            const appName = configService.get<string>('app.name', 'clawdbot-social');
            const appEnv = configService.get<string>('app.env', 'development');
            const redisUrl = configService.get<string>('redis.queue.url');

            return {
              connection: {
                url: redisUrl,
                connectionName: `${appName}-${appEnv}:processor`,
              },
              prefix: configService.get<string>('redis.queue.namespace', 'Queue'),
              defaultJobOptions: {
                backoff: {
                  type: 'exponential',
                  delay: 3000,
                },
                attempts: 3,
                removeOnComplete: 20,
                removeOnFail: 50,
              },
            };
          },
        }),
      ],
    };
  }
}
