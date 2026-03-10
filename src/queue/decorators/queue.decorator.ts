import { Processor } from '@nestjs/bullmq';
import { NestWorkerOptions } from '@nestjs/bullmq/dist/interfaces/worker-options.interface';
import { QueueProcessorConfigKey } from '../constants/queue.constant';
import { EnumQueue } from '../enums/queue.enum';

export function QueueProcessor(
  name: EnumQueue,
  options?: Omit<NestWorkerOptions, 'name'>,
): ClassDecorator {
  const appName = process.env.APP_NAME || 'clawdbot-social';
  const appEnv = process.env.APP_ENV || process.env.NODE_ENV || 'development';

  return Processor(
    {
      name: String(name),
      configKey: QueueProcessorConfigKey,
    },
    {
      name: `${appName}-${appEnv}:${String(name)}:consumer`,
      ...options,
    },
  );
}
