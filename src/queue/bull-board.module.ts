import { Module } from '@nestjs/common';
import { BullBoardModule } from '@bull-board/nestjs';
import { ExpressAdapter } from '@bull-board/express';
import { ConfigModule, ConfigService } from '@nestjs/config';
import * as basicAuth from 'express-basic-auth';
import { EnumQueue } from './enums/queue.enum';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';

/**
 * Bull Board Dashboard Module
 * Provides web UI for monitoring and managing BullMQ queues
 */
@Module({
  imports: [
    BullBoardModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        route: '/admin/queues',
        adapter: ExpressAdapter,
        middleware: basicAuth({
          users: {
            [configService.get<string>('bullboard.username', 'admin')]: configService.get<string>(
              'bullboard.password',
              'admin123',
            ),
          },
          challenge: true,
          realm: 'Bull Board Admin',
        }),
      }),
    }),
    // Register queues for Bull Board monitoring
    BullBoardModule.forFeature({
      name: EnumQueue.LAUNCH_TASK,
      adapter: BullMQAdapter as any,
    }),
    BullBoardModule.forFeature({
      name: EnumQueue.PROCESS_EMBEDDING_BATCH,
      adapter: BullMQAdapter as any,
    }),
    BullBoardModule.forFeature({
      name: EnumQueue.EVENTS,
      adapter: BullMQAdapter as any,
    }),
    BullBoardModule.forFeature({
      name: EnumQueue.VIDEO_GENERATION_SUBMIT,
      adapter: BullMQAdapter as any,
    }),
    BullBoardModule.forFeature({
      name: EnumQueue.VIDEO_GENERATION_FETCH,
      adapter: BullMQAdapter as any,
    }),
  ],
})
export class BullBoardConfigModule {}
