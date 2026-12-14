import { Injectable, Logger } from '@nestjs/common';
import * as webpush from 'web-push';
import { and, eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';

export interface WebPushPayload {
  notificationId?: string;
  title: string;
  body: string;
  url: string;
  category: string;
  tag?: string;
  icon?: string;
  badge?: string;
}

export interface WebPushAttemptResult {
  subscriptionId: string;
  host: string;
  ok: boolean;
  statusCode: number | null;
  removed: boolean;
  error?: string;
}

export interface WebPushDispatchSummary {
  configured: boolean;
  subscriptionCount: number;
  sent: number;
  removed: number;
  failed: number;
  results: WebPushAttemptResult[];
}

function safeEndpointHost(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch {
    return 'unknown-host';
  }
}

@Injectable()
export class WebPushService {
  private readonly logger = new Logger(WebPushService.name);
  private configuredVapidSignature: string | null = null;

  constructor(private readonly dbService: DatabaseService) {}

  private getVapidConfig() {
    const publicKey = (process.env.VAPID_PUBLIC_KEY || '').replace(/^["']|["']$/g, '').trim();
    const privateKey = (process.env.VAPID_PRIVATE_KEY || '').replace(/^["']|["']$/g, '').trim();
    const subject =
      (process.env.VAPID_SUBJECT || 'mailto:support@taptch.com')
        .replace(/^["']|["']$/g, '')
        .trim();
    return { publicKey, privateKey, subject };
  }

  isConfigured(): boolean {
    const { publicKey, privateKey } = this.getVapidConfig();
    return Boolean(publicKey && privateKey);
  }

  getPublicConfig(): { configured: boolean; publicKey: string | null } {
    const { publicKey, privateKey } = this.getVapidConfig();
    if (!publicKey || !privateKey) {
      return { configured: false, publicKey: null };
    }
    return { configured: true, publicKey };
  }

  private ensureVapidConfigured(): boolean {
    const { publicKey, privateKey, subject } = this.getVapidConfig();
    if (!publicKey || !privateKey) {
      return false;
    }
    const sig = `${subject}:${publicKey}`;
    if (this.configuredVapidSignature !== sig) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.configuredVapidSignature = sig;
    }
    return true;
  }

  async sendToUserSubscriptions(
    userId: string,
    payload: WebPushPayload,
  ): Promise<WebPushDispatchSummary> {
    if (!this.ensureVapidConfigured()) {
      this.logger.warn(
        `Web Push skipped (VAPID not configured) notificationId=${payload.notificationId || 'none'} userId=${userId}`,
      );
      return {
        configured: false,
        subscriptionCount: 0,
        sent: 0,
        removed: 0,
        failed: 0,
        results: [],
      };
    }

    const subscriptions = await this.dbService.db
      .select()
      .from(schema.pushSubscriptions)
      .where(
        and(
          eq(schema.pushSubscriptions.userId, userId),
          eq(schema.pushSubscriptions.isActive, true),
        ),
      );

    if (subscriptions.length === 0) {
      return {
        configured: true,
        subscriptionCount: 0,
        sent: 0,
        removed: 0,
        failed: 0,
        results: [],
      };
    }

    const serializedPayload = JSON.stringify({
      notificationId: payload.notificationId,
      title: payload.title,
      body: payload.body,
      icon: payload.icon || '/assets/brand/icon-192.png',
      badge: payload.badge || '/favicon-32x32.png',
      tag: payload.tag || `taptch-${payload.category}`,
      data: {
        url: payload.url || '/notifications',
        notificationId: payload.notificationId,
        category: payload.category,
      },
    });

    let sent = 0;
    let removed = 0;
    let failed = 0;

    const results: WebPushAttemptResult[] = await Promise.all(
      subscriptions.map(async (sub): Promise<WebPushAttemptResult> => {
        const host = safeEndpointHost(sub.endpoint);
        try {
          const pushResponse = await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            serializedPayload,
            { TTL: 60 * 60 * 24, timeout: 10_000 },
          );
          const statusCode = pushResponse?.statusCode ?? 201;
          sent += 1;

          await this.dbService.db
            .update(schema.pushSubscriptions)
            .set({ lastUsedAt: new Date(), updatedAt: new Date() })
            .where(eq(schema.pushSubscriptions.id, sub.id));

          this.logger.log(
            `Web Push delivered notificationId=${payload.notificationId || 'none'} userId=${userId} subscriptionId=${sub.id} host=${host} statusCode=${statusCode}`,
          );

          return {
            subscriptionId: sub.id,
            host,
            ok: true,
            statusCode,
            removed: false,
          };
        } catch (err: unknown) {
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: unknown }).statusCode) || null
              : null;
          const errorMsg = err instanceof Error ? err.message : String(err);

          if (statusCode === 404 || statusCode === 410) {
            removed += 1;
            await this.dbService.db
              .delete(schema.pushSubscriptions)
              .where(eq(schema.pushSubscriptions.id, sub.id));
            this.logger.warn(
              `Web Push expired subscription removed notificationId=${payload.notificationId || 'none'} userId=${userId} subscriptionId=${sub.id} host=${host} statusCode=${statusCode}`,
            );
            return {
              subscriptionId: sub.id,
              host,
              ok: false,
              statusCode,
              removed: true,
              error: `Subscription expired (${statusCode})`,
            };
          }

          failed += 1;
          this.logger.warn(
            `Web Push failed notificationId=${payload.notificationId || 'none'} userId=${userId} subscriptionId=${sub.id} host=${host} statusCode=${statusCode ?? 'network'} error=${errorMsg}`,
          );
          return {
            subscriptionId: sub.id,
            host,
            ok: false,
            statusCode,
            removed: false,
            error: errorMsg,
          };
        }
      }),
    );

    return {
      configured: true,
      subscriptionCount: subscriptions.length,
      sent,
      removed,
      failed,
      results,
    };
  }
}
