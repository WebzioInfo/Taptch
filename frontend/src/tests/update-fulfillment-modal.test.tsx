// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { UpdateFulfillmentModal } from '../pages/admin/orders/UpdateFulfillmentModal';
import type { AdminOrderRow } from '../pages/admin/orders/types';

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
}

describe('UpdateFulfillmentModal authoritative status & conflict recovery', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.restoreAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  const staleOrder: AdminOrderRow = {
    id: 'ord_5059',
    orderNumber: 'TAP-2026-5059',
    userId: 'u_1',
    customerName: 'Alex Morgan',
    customerEmail: 'alex@taptch.com',
    productName: 'Metal NFC Card',
    quantity: 1,
    totalAmount: 2499,
    paymentStatus: 'COD_PENDING',
    orderStatus: 'ORDER_CONFIRMED',
    createdAt: '2026-12-14T00:00:00.000Z',
  };

  it('fetches the latest authoritative order status on open and ignores stale list status', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValue({
      ...staleOrder,
      orderStatus: 'CARD_READY',
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <UpdateFulfillmentModal
            order={staleOrder}
            onClose={() => undefined}
            onUpdated={() => undefined}
          />
        </QueryClientProvider>,
      );
    });
    await flush();

    const text = document.body.textContent || '';
    expect(text).toContain('Current stage: Ready for Dispatch');
    expect(text).toContain('Move to Shipped');
    expect(text).not.toContain('CARD_READY');
  });

  it('refreshes order and shows friendly message on 409 conflict', async () => {
    let fetchCount = 0;
    vi.spyOn(ApiClient, 'get').mockImplementation(async () => {
      fetchCount += 1;
      return {
        ...staleOrder,
        orderStatus: fetchCount === 1 ? 'CARD_PRODUCTION' : 'CARD_READY',
      };
    });
    vi.spyOn(ApiClient, 'patch').mockRejectedValue(
      Object.assign(new Error('Conflict'), { statusCode: 409 }),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <UpdateFulfillmentModal
            order={staleOrder}
            onClose={() => undefined}
            onUpdated={() => undefined}
          />
        </QueryClientProvider>,
      );
    });
    await flush();

    const checkbox = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    await act(async () => {
      checkbox.click();
    });

    const submitBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Move to Ready for Dispatch'),
    ) as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
    await act(async () => {
      submitBtn.click();
    });
    await flush();

    const text = document.body.textContent || '';
    expect(text).toContain(
      "This order was updated elsewhere. We've refreshed the latest order status. Please review and try again.",
    );
    expect(text).toContain('Current stage: Ready for Dispatch');
    expect(text).not.toContain('CARD_PRODUCTION');
    expect(text).not.toContain('CARD_READY');
  });
});
