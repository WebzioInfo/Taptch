import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Param,
  Query,
  Body,
  Req,
  Res,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import type { ActorContext } from '../../common/types';
import { NotificationsService } from './notifications.service';
import { WebPushService } from './web-push.service';
import { NotificationStreamService } from './notification-stream.service';

@ApiTags('Notifications')
@Controller('api/v1/notifications')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly webPushService: WebPushService,
    private readonly streamService: NotificationStreamService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List paginated notifications for the authenticated user' })
  async list(
    @CurrentActor() actor: ActorContext,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('filter') filter?: 'all' | 'unread',
    @Query('category') category?: string,
  ) {
    return this.notificationsService.listForActor(actor, {
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 20,
      filter: filter === 'unread' ? 'unread' : 'all',
      category,
    });
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  async unreadCount(@CurrentActor() actor: ActorContext) {
    return this.notificationsService.getUnreadCount(actor);
  }

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'Get public VAPID key for Web Push subscription' })
  getVapidPublicKey() {
    return this.webPushService.getPublicConfig();
  }

  @Get('stream')
  @ApiOperation({ summary: 'Authenticated Server-Sent Events stream for real-time notifications' })
  async stream(
    @CurrentActor() actor: ActorContext,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const unregister = this.streamService.registerClient(actor.userId, res);

    const { unreadCount } = await this.notificationsService.getUnreadCount(actor);
    res.write(`event: connected\ndata: ${JSON.stringify({ unreadCount })}\n\n`);

    req.on('close', () => {
      unregister();
    });
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllRead(@CurrentActor() actor: ActorContext) {
    return this.notificationsService.markAllRead(actor);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markRead(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.notificationsService.markRead(actor, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a notification' })
  async deleteNotification(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.notificationsService.deleteNotification(actor, id);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Fetch notification preferences for the authenticated user' })
  async getPreferences(@CurrentActor() actor: ActorContext) {
    return this.notificationsService.getPreferences(actor);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update notification preferences for the authenticated user' })
  async updatePreferences(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    return this.notificationsService.updatePreferences(actor, body);
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'List registered push notification devices for the authenticated user' })
  async listSubscriptions(@CurrentActor() actor: ActorContext) {
    return this.notificationsService.listSubscriptions(actor);
  }

  @Post('subscriptions')
  @ApiOperation({ summary: 'Register or refresh a Web Push subscription for the current device' })
  async registerSubscription(
    @CurrentActor() actor: ActorContext,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    const userAgent = req.headers['user-agent'] || undefined;
    return this.notificationsService.registerSubscription(actor, body, userAgent);
  }

  @Delete('subscriptions/:id')
  @ApiOperation({ summary: 'Remove a Web Push subscription by ID' })
  async removeSubscription(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.notificationsService.removeSubscription(actor, id);
  }

  @Post('subscriptions/unsubscribe')
  @ApiOperation({ summary: 'Remove a Web Push subscription by endpoint URL' })
  async unsubscribeByEndpoint(
    @CurrentActor() actor: ActorContext,
    @Body() body: { endpoint?: string },
  ) {
    return this.notificationsService.removeSubscription(actor, body?.endpoint || '');
  }

  @Post('test-push')
  @ApiOperation({ summary: 'Development-only: send a real Web Push test notification to current user' })
  async sendTestPush(@CurrentActor() actor: ActorContext) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Test push endpoint is disabled in production.');
    }
    return this.notificationsService.sendTestPushForActor(actor);
  }
}
