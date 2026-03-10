import { Global, Module } from '@nestjs/common';
import { TelegramMonitorService } from './telegram-monitor.service';

@Global()
@Module({
  providers: [TelegramMonitorService],
  exports: [TelegramMonitorService],
})
export class TelegramMonitorModule {}
