// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminOrdersPage } from '../pages/admin/AdminOrdersPage';
import { ApiClient } from '../services/api';

vi.mock('../hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    role: 'admin',
    can: () => true,
    isLoading: false,
  }),
}));

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  act(() => {
    root.render(
      <MemoryRouter>
        <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
      </MemoryRouter>,
    );
  });
}

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
}

describe('Phase 3A AdminOrdersPage', () => {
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

  it('renders order list and supports fulfillment modal mutation', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValueOnce({
      items: [
        {
          id: 'ord_1',
          orderNumber: 'ORD-1001',
          material: 'metal',
          quantity: 1,
          totalAmount: 2949,
          currency: 'INR',
          orderStatus: 'ORDER_CONFIRMED',
          paymentStatus: 'PAID',
          courierName: null,
          trackingNumber: null,
          createdAt: new Date().toISOString(),
          user: { id: 'u_1', name: 'Alice', email: 'alice@example.com' },
          items: [],
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    vi.mocked(ApiClient.get).mockResolvedValueOnce({ id: 'ord_1', orderNumber: 'ORD-1001', orderStatus: 'ORDER_CONFIRMED', paymentStatus: 'PAID' });
    const patchSpy = vi.spyOn(ApiClient, 'patch').mockResolvedValue({ success: true });

    renderWithQuery(<AdminOrdersPage />);
    await flush();
    expect(container.textContent).toContain('ORD-1001');

    const fulfillBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Update'),
    );
    act(() => {
      fulfillBtn!.click();
    });
    await flush();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Update Order #ORD-1001');
    expect(dialog?.textContent).toContain('Current stage');
    expect(dialog?.textContent).toContain('Confirmed');
    expect(dialog?.textContent).toContain('Next step');
    expect(dialog?.textContent).toContain('Processing');

    // Move button is disabled until confirmation checkbox is checked
    const moveBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Move to Processing'),
    ) as HTMLButtonElement;
    expect(moveBtn).toBeTruthy();
    expect(moveBtn.disabled).toBe(true);

    const checkbox = dialog!.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    act(() => {
      checkbox.click();
    });
    expect(moveBtn.disabled).toBe(false);

    act(() => {
      moveBtn.click();
    });
    await flush();

    expect(patchSpy).toHaveBeenCalledWith('/api/v1/admin/orders/ord_1/fulfillment', {
      orderStatus: 'CARD_PRODUCTION',
      expectedCurrentStatus: 'ORDER_CONFIRMED',
      courierName: undefined,
      trackingNumber: undefined,
    });
  });

  it('renders error state when API fails', async () => {
    vi.spyOn(ApiClient, 'get').mockRejectedValueOnce(new Error('403 Forbidden'));
    renderWithQuery(<AdminOrdersPage />);
    await flush();
    expect(container.textContent).toContain('403 Forbidden');
  });

  it('opens centered Order Details modal with all 6 sections, multi-item cards, and closes on Escape', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/admin/orders/ord_multi_1')) {
        return {
          id: 'ord_multi_1',
          orderNumber: 'ORD-9001',
          material: 'metal',
          quantity: 2,
          subtotal: 3000,
          discountAmount: 298,
          shippingCost: 99,
          taxAmount: 540,
          totalAmount: 3341,
          currency: 'INR',
          orderStatus: 'CARD_PRODUCTION',
          paymentStatus: 'PAID',
          paymentMethod: 'razorpay',
          paymentReference: 'pay_Rzp123',
          courierName: 'BlueDart',
          trackingNumber: 'BD-9988',
          trackingUrl: 'https://bluedart.example/BD-9988',
          createdAt: '2026-11-30T10:00:00.000Z',
          user: {
            id: 'u_biz_1',
            name: 'Priya Sharma',
            email: 'priya@essar.example.com',
            phoneNumber: '+91 98765 43210',
            accountType: 'business',
            business: 'Essar Enterprises',
          },
          shippingAddress: {
            recipientName: 'Priya Sharma',
            phone: '+91 98765 43210',
            street: '42 MG Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560001',
            country: 'India',
          },
          items: [
            {
              id: 'item_1',
              productName: 'Obsidian Metal NFC Card',
              variantName: 'Brushed Gold',
              material: 'metal',
              colorName: 'Brushed Gold',
              color: '#D4AF37',
              finish: 'brushed-metal',
              unitPrice: 2499,
              quantity: 1,
              total: 2499,
              customization: { cardName: 'PRIYA SHARMA', cardTitle: 'Director' },
              cards: [
                {
                  id: 'pc_1',
                  unitIndex: 1,
                  cardCode: 'TP-GOLD-01',
                  status: 'ASSIGNED',
                  profileAssignmentStatus: 'PROFILE_ATTACHED',
                  material: 'metal',
                  colorName: 'Brushed Gold',
                  profile: {
                    id: 'prof_1',
                    displayName: 'Priya Essar',
                    slug: 'priya-essar',
                    profileType: 'business',
                  },
                },
              ],
            },
            {
              id: 'item_2',
              productName: 'Matte Black PVC Card',
              variantName: 'Matte Black',
              material: 'pvc',
              colorName: 'Matte Black',
              unitPrice: 799,
              quantity: 1,
              total: 799,
              cards: [
                {
                  id: 'pc_2',
                  unitIndex: 2,
                  cardCode: null,
                  status: 'UNASSIGNED',
                  profileAssignmentStatus: 'AWAITING_PROFILE',
                  material: 'pvc',
                  colorName: 'Matte Black',
                  profile: null,
                },
              ],
            },
          ],
          assignedCards: [
            { id: 'pc_1', orderItemId: 'item_1', cardCode: 'TP-GOLD-01', status: 'ASSIGNED' },
            { id: 'pc_2', orderItemId: 'item_2', cardCode: null, status: 'UNASSIGNED' },
          ],
          payment: {
            id: 'pay_1',
            paymentMethod: 'razorpay',
            amount: 3341,
            status: 'PAID',
            gatewayPaymentId: 'pay_Rzp123',
            createdAt: '2026-11-30T10:01:00.000Z',
          },
          statusHistory: [
            {
              id: 'h_1',
              status: 'CARD_PRODUCTION',
              title: 'Card in Production',
              description: 'Engraving queued',
              createdAt: '2026-11-30T10:05:00.000Z',
            },
          ],
        };
      }
      return {
        items: [
          {
            id: 'ord_multi_1',
            orderNumber: 'ORD-9001',
            material: 'metal',
            quantity: 2,
            totalAmount: 3341,
            currency: 'INR',
            orderStatus: 'CARD_PRODUCTION',
            paymentStatus: 'PAID',
            courierName: 'BlueDart',
            trackingNumber: 'BD-9988',
            createdAt: '2026-11-30T10:00:00.000Z',
            user: { id: 'u_biz_1', name: 'Priya Sharma', email: 'priya@essar.example.com' },
            items: [{ id: 'item_1', productName: 'Obsidian Metal NFC Card', quantity: 1 }],
            assignedCards: [{ id: 'pc_1', cardCode: 'TP-GOLD-01', status: 'ASSIGNED' }],
          },
        ],
        total: 1,
        page: 1,
        pageSize: 20,
      };
    });

    renderWithQuery(<AdminOrdersPage />);
    await flush();

    const orderRow = Array.from(container.querySelectorAll<HTMLTableRowElement>('tbody tr')).find((b) =>
      b.textContent?.includes('ORD-9001'),
    );
    expect(orderRow).toBeTruthy();
    act(() => {
      orderRow!.click();
    });
    await flush();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    const modalText = dialog?.textContent || '';

    // Section A–F checks
    expect(modalText).toContain('Order #ORD-9001');
    expect(modalText).toContain('Priya Sharma');
    expect(modalText).toContain('business');
    expect(modalText).toContain('+91 98765 43210');
    expect(modalText).toContain('View Customer');
    expect(modalText).toContain('Obsidian Metal NFC Card');
    expect(modalText).toContain('Matte Black PVC Card');
    expect(modalText).toContain('TP-GOLD-01');
    expect(modalText).toContain('Priya Essar (/priya-essar)');
    expect(modalText).toContain('Unassigned');
    expect(modalText).toContain('Razorpay');
    expect(modalText).toContain('pay_Rzp123');
    expect(modalText).toContain('42 MG Road');
    expect(modalText).toContain('Bengaluru, Karnataka 560001 · India');
    expect(modalText).toContain('BlueDart');
    expect(modalText).toContain('BD-9988');
    expect(modalText).toContain('3,000');
    expect(modalText).toContain('Discount−₹298');
    expect(modalText).toContain('540');
    expect(modalText).toContain('3,341');

    // Escape closes the modal
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await flush();
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });
});
