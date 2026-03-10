import { NestFactory } from '@nestjs/core';
import { AppSchedulerModule } from './app.module';
import { ConfigService } from '@nestjs/config';

async function bootstrapScheduler() {
  const app = await NestFactory.create(AppSchedulerModule);
  const configService = app.get(ConfigService);

  // Get config
  const port = configService.get<number>('app.scheduler.port');
  // Global interceptors
  app.useGlobalInterceptors();

  // No need to listen on a port for scheduler
  if (port) {
    await app.listen(port);
  } else {
    await app.init();
  }

  console.log(`
  ⏰ [SCHEDULER SERVER] CronJob/Scheduler is running
  `);
}

export { bootstrapScheduler };
