import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { WebPushService } from './web-push.service';
import { NotificationStreamService } from './notification-stream.service';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, WebPushService, NotificationStreamService],
  exports: [NotificationsService, WebPushService, NotificationStreamService],
})
export class NotificationsModule {}
