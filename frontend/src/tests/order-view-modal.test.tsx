// @vitest-environment jsdom
import React, { act } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { OrderViewModal } from '../pages/admin/orders/OrderViewModal';

vi.mock('../components/cards/NfcCardArtwork', () => ({
  NfcCardArtwork: ({ side, design }: { side: string; design: { front: { name: string } } }) => (
    <div data-testid="nfc-artwork" data-side={side}>
      {design.front.name}
    </div>
  ),
}));

describe('OrderViewModal — Card Design, Entered Details & Production Files', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let queryClient: QueryClient;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  function renderModal(orderId: string | null) {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <OrderViewModal
              orderId={orderId}
              canManage={true}
              onClose={() => {}}
              onOpenUpdate={() => {}}
            />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    });
  }

  async function flush() {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
  }

  it('renders Card design preview, Front/Back toggle, Entered details, and Production files', async () => {
    const frontJson = JSON.stringify({
      productId: 'prod_metal_black',
      variantId: 'var_metal_black',
      material: 'metal',
      surface: 'black',
      front: {
        template: 'executive-minimal',
        fontFamily: "'Inter', sans-serif",
        casing: 'uppercase',
        spacing: 'wide',
        foil: 'gold',
        name: 'Aarav Mehta',
        title: 'Founder',
        extra: '+91 98765 00000',
      },
      back: {
        qr: { enabled: true, data: 'https://taptch.com/aarav', position: 'center', size: 168 },
        logo: { url: 'https://res.cloudinary.com/taptch/image/upload/v1/logo.png', publicId: null, position: 'top-left', scale: 1 },
      },
    });

    vi.spyOn(ApiClient, 'get').mockResolvedValueOnce({
      order: {
        id: 'ord-1',
        orderNumber: 'TAP-2026-1686',
        userId: 'u-1',
        productName: 'Metal NFC Card',
        quantity: 1,
        totalAmount: 2499,
        paymentStatus: 'PAID',
        orderStatus: 'ORDER_CONFIRMED',
        createdAt: '2026-12-10T10:00:00.000Z',
      },
      items: [
        {
          id: 'item-1',
          productName: 'Metal NFC Card',
          variantName: 'Brushed Black Metal',
          quantity: 1,
          unitPrice: 2499,
          totalPrice: 2499,
          hasSavedDesign: true,
          designSnapshotJson: JSON.stringify({
            designId: 'd-1',
            frontCanvasJson: frontJson,
            capturedAt: '2026-12-10T10:00:00.000Z',
          }),
          designSnapshot: {
            designId: 'd-1',
            name: 'Aarav Card',
            material: 'metal',
            surface: 'black',
            finish: 'gold',
            color: '#181B20',
            colorName: 'Brushed Black Metal',
            template: 'executive-minimal',
            fontFamily: "'Inter', sans-serif",
            casing: 'uppercase',
            spacing: 'wide',
            hasBackSide: true,
            frontCanvasJson: frontJson,
            backCanvasJson: null,
            capturedAt: '2026-12-10T10:00:00.000Z',
            updatedAt: null,
          },
          enteredFields: [
            { key: 'name', label: 'Name on Card', value: 'Aarav Mehta' },
            { key: 'title', label: 'Designation / Role', value: 'Founder' },
          ],
          assets: [
            {
              kind: 'logo',
              label: 'Uploaded Logo',
              url: 'https://res.cloudinary.com/taptch/image/upload/v1/logo.png',
            },
          ],
          cards: [
            {
              id: 'card-1',
              cardCode: 'TAP-001',
              status: 'ASSIGNED',
              nfcUrl: 'https://taptch.com/aarav',
            },
          ],
        },
      ],
    });

    renderModal('ord-1');
    await flush();

    const text = document.body.textContent || '';
    expect(text).toContain('Order #TAP-2026-1686');
    expect(text).toContain('Card design');
    expect(text).toContain('Entered details');
    expect(text).toContain('Production files');
    expect(text).toContain('Aarav Mehta');
    expect(text).toContain('Founder');
    expect(text).toContain('Download print file (85.6×54mm)');
    expect(text).toContain('Uploaded Logo');
    expect(text).toContain('https://taptch.com/aarav');

    const artwork = document.body.querySelector('[data-testid="nfc-artwork"]');
    expect(artwork?.getAttribute('data-side')).toBe('front');

    const backBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Back',
    );
    expect(backBtn).toBeTruthy();
    act(() => {
      backBtn!.click();
    });
    expect(document.body.querySelector('[data-testid="nfc-artwork"]')?.getAttribute('data-side')).toBe(
      'back',
    );
  });

  it('renders real empty state when no card design was saved for an item', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValueOnce({
      order: {
        id: 'ord-old',
        orderNumber: 'TAP-2025-0001',
        userId: 'u-2',
        productName: 'PVC NFC Card',
        quantity: 1,
        totalAmount: 1499,
        paymentStatus: 'PAID',
        orderStatus: 'DELIVERED',
        createdAt: '2025-11-01T10:00:00.000Z',
      },
      items: [
        {
          id: 'item-old',
          productName: 'PVC NFC Card',
          variantName: 'Matte Black PVC',
          quantity: 1,
          unitPrice: 1499,
          totalPrice: 1499,
          hasSavedDesign: false,
          designSnapshotJson: JSON.stringify({ capturedAt: '2025-11-01T10:00:00.000Z' }),
        },
      ],
    });

    renderModal('ord-old');
    await flush();

    expect(document.body.textContent).toContain('No card design was saved for this item');
    expect(document.body.querySelector('[data-testid="nfc-artwork"]')).toBeNull();
  });
});
