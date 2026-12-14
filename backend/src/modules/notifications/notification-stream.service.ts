import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { Response } from 'express';

@Injectable()
export class NotificationStreamService implements OnModuleDestroy {
  private readonly clientsByUser = new Map<string, Set<Response>>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor() {
    this.heartbeatTimer = setInterval(() => {
      for (const [, clients] of this.clientsByUser) {
        for (const res of clients) {
          try {
            res.write(': ping\n\n');
          } catch {
            // Connection cleanup happens on close event
          }
        }
      }
    }, 25_000);
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  onModuleDestroy() {
    clearInterval(this.heartbeatTimer);
    for (const [, clients] of this.clientsByUser) {
      for (const res of clients) {
        try {
          res.end();
        } catch {
          // ignore
        }
      }
    }
    this.clientsByUser.clear();
  }

  registerClient(userId: string, res: Response): () => void {
    let set = this.clientsByUser.get(userId);
    if (!set) {
      set = new Set<Response>();
      this.clientsByUser.set(userId, set);
    }
    set.add(res);

    return () => {
      const current = this.clientsByUser.get(userId);
      if (!current) return;
      current.delete(res);
      if (current.size === 0) {
        this.clientsByUser.delete(userId);
      }
    };
  }

  sendToUser(userId: string, eventName: string, payload: unknown) {
    const clients = this.clientsByUser.get(userId);
    if (!clients || clients.size === 0) return;

    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of clients) {
      try {
        res.write(frame);
      } catch {
        // Ignore broken pipe; close listener removes it
      }
    }
  }

  getActiveConnectionCount(userId?: string): number {
    if (userId) {
      return this.clientsByUser.get(userId)?.size ?? 0;
    }
    let total = 0;
    for (const [, set] of this.clientsByUser) {
      total += set.size;
    }
    return total;
  }
}
