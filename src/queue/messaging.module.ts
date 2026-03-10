import { Global, Module } from '@nestjs/common';
import { QueueRegisterModule } from './queue.register.module';
import { QueueModule } from './queue.module';

/**
 * Global messaging module for queue-based communication
 * Provides queue infrastructure and publishers for the application
 */
@Global()
@Module({
  imports: [QueueRegisterModule.forRoot(), QueueModule],
  providers: [],
  exports: [QueueModule],
})
export class MessagingModule {}
