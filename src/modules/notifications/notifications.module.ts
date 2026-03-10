import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './controllers/notifications.controller';
import { NotificationsService } from './services/notifications.service';
import { SaveNotificationService } from './services/save-notification.service';

@Global()
@Module({
  imports: [],
  controllers: [NotificationsController],
  providers: [NotificationsService, SaveNotificationService],
  exports: [NotificationsService, SaveNotificationService],
})
export class NotificationsModule {}
