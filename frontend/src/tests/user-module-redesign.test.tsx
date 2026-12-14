// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from '../layouts/AppLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { DashboardShopPage } from '../pages/DashboardShopPage';
import { CardsPage } from '../pages/CardsPage';
import { OrdersPage } from '../pages/OrdersPage';
import { OrderTrackingPage } from '../pages/OrderTrackingPage';
import { OrderConfirmationPage } from '../pages/OrderConfirmationPage';
import { mapPaymentStatus, mapOrderStatus, mapCardStatus, mapTicketStatus } from '../components/user/UserPrimitives';
import { ApiClient } from '../services/api';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function renderRoute(path: string, element: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => {
    root.render(
      <MemoryRouter key={path} initialEntries={[path]}>
        <QueryClientProvider client={qc}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={element} />
              <Route path="/dashboard/nfc-shop" element={element} />
              <Route path="/dashboard/my-nfc-cards" element={element} />
              <Route path="/orders" element={element} />
              <Route path="/orders/:id/track" element={element} />
            </Route>
            <Route path="/orders/:id/confirmation" element={element} />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    );
  });
}

async function flush(ms = 35) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

describe('User Module Redesign & Status Mapping', () => {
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

  it('maps payment, order, card, and ticket statuses cleanly without raw enums', () => {
    expect(mapPaymentStatus('not_applicable', 'online', 1499).label).toBe('None');
    expect(mapPaymentStatus('PAID', 'upi', 1499).label).toBe('Paid');
    expect(mapPaymentStatus('cod_pending', 'cod', 2949).label).toBe('Pay ₹2,949 on delivery');
    expect(mapPaymentStatus('PENDING', 'upi', 1499).label).toBe('Payment pending');

    expect(mapOrderStatus('DELIVERED').label).toBe('Delivered');
    expect(mapOrderStatus('DISPATCHED').label).toBe('Shipped');
    expect(mapOrderStatus('SHIPPED').label).toBe('Shipped');
    expect(mapOrderStatus('CARD_READY').label).toBe('Ready for Dispatch');
    expect(mapOrderStatus('CARD_PRODUCTION').label).toBe('Processing');
    expect(mapOrderStatus('ORDER_CONFIRMED').label).toBe('Confirmed');
    expect(mapOrderStatus('CANCELLED').label).toBe('Cancelled');

    expect(mapCardStatus('SUSPENDED').isLocked).toBe(true);
    expect(mapCardStatus('ACTIVE').label).toBe('Active');
    expect(mapCardStatus('PENDING_REGISTRATION').label).toBe('Awaiting registration');

    expect(mapTicketStatus('awaiting_customer').label).toBe('Awaiting your reply');
    expect(mapTicketStatus('awaiting_support').label).toBe('Awaiting support');
    expect(mapTicketStatus('in_progress').label).toBe('In progress');
    expect(mapTicketStatus('resolved').label).toBe('Resolved');
  });

  it('renders DashboardLayout black sidebar + mobile bottom bar and Profiles list', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u1', name: 'Webzio Tech', email: 'contact@webzio.in', systemRole: 'user', accountType: 'personal' },
          session: { token: 't', expiresAt: '2099-01-01' },
        };
      }
      if (url === '/api/v1/profiles') {
        return [
          { id: 'p1', displayName: 'Aarav Sharma', slug: 'aarav', headline: 'Product Designer', status: 'PUBLISHED' },
          { id: 'p2', displayName: 'Studio Draft', slug: 'studio-work', headline: 'Agency', status: 'DRAFT' },
        ];
      }
      if (url === '/api/v1/entitlements/me') {
        return { maxProfiles: 5, tier: 'mini' };
      }
      if (url === '/api/v1/notifications') return [];
      return null;
    });

    renderRoute('/dashboard', <DashboardPage />);
    await flush();

    const text = container.textContent || '';
    expect(text).toContain('Profiles');
    expect(text).toContain('Purchase NFC Cards');
    expect(text).toContain('My NFC Cards');
    expect(text).toContain('Orders');
    expect(text).toContain('Support');
    expect(text).toContain('Aarav Sharma');
    expect(text).toContain('/aarav');
    expect(text).toContain('Published');
    expect(text).toContain('Draft');
    expect(text).toContain('Live card');
  });

  it('renders CardsPage with locked card hiding URL/profile/copy and normal cards showing URL & Select profile', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u1', name: 'Webzio Tech', email: 'contact@webzio.in', systemRole: 'user', accountType: 'personal' },
          session: { token: 't', expiresAt: '2099-01-01' },
        };
      }
      if (url === '/api/v1/cards/purchased') {
        return [
          {
            id: 'c-active',
            productName: 'Metal NFC Card — Silver',
            material: 'metal',
            colorName: 'Silver',
            status: 'ACTIVE',
            isRegistered: true,
            profileAttached: true,
            profileId: 'p1',
            profile: { displayName: 'Aarav', slug: 'aarav', profileType: 'personal' },
            publicUrl: 'https://taptch.com/nfc/abc123',
            orderNumber: 'TAP-1001',
          },
          {
            id: 'c-locked',
            productName: 'Metal NFC Card — Gold',
            cardCode: 'TPZ2EB308',
            material: 'metal',
            colorName: 'Gold',
            status: 'SUSPENDED',
            isLocked: true,
            orderNumber: 'TAP-1002',
            publicUrl: 'https://taptch.com/nfc/should-not-appear',
          },
        ];
      }
      if (url === '/api/v1/cards' || url === '/api/v1/profiles' || url === '/api/v1/notifications') return [];
      return null;
    });

    renderRoute('/dashboard/my-nfc-cards', <CardsPage />);
    await flush(150);

    const text = container.textContent || '';
    expect(text).toContain('Metal NFC Card — Silver');
    expect(text).toContain('localhost:5173/c-active');
    expect(text).toContain('Change profile');
    expect(text).toContain('Metal NFC Card — Gold');
    expect(text).toContain('Suspended');
    expect(text).toContain('Contact support');
    expect(text).not.toContain('should-not-appear');
  });

  it('renders OrdersPage, OrderTrackingPage, and OrderConfirmationPage with mapped statuses', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u1', name: 'Webzio Tech', email: 'contact@webzio.in', systemRole: 'user', accountType: 'personal' },
          session: { token: 't', expiresAt: '2099-01-01' },
        };
      }
      if (url === '/api/v1/orders') {
        return [
          {
            id: 'ord-1',
            orderNumber: 'TAP-2026-8012',
            totalAmount: 2949,
            paymentStatus: 'PAID',
            paymentMethod: 'upi',
            orderStatus: 'SHIPPED',
            items: [{ productName: 'Metal NFC Card — Black', quantity: 1 }],
          },
          {
            id: 'ord-2',
            orderNumber: 'TAP-2026-7840',
            totalAmount: 1499,
            paymentStatus: 'not_applicable',
            paymentMethod: 'online',
            orderStatus: 'ORDER_CONFIRMED',
            items: [{ productName: 'PVC NFC Card — White', quantity: 1 }],
          },
        ];
      }
      if (url === '/api/v1/orders/ord-1') {
        return {
          id: 'ord-1',
          orderNumber: 'TAP-2026-8012',
          totalAmount: 2949,
          paymentStatus: 'PAID',
          paymentMethod: 'upi',
          orderStatus: 'ORDER_CONFIRMED',
          cardMaterial: 'metal',
          shippingAddress: { fullName: 'Aarav', city: 'Kochi', state: 'Kerala', pincode: '682001' },
          items: [{ productName: 'Metal NFC Card — Black', quantity: 1, unitPrice: 2499 }],
        };
      }
      if (url === '/api/v1/notifications') return [];
      return null;
    });

    renderRoute('/orders', <OrdersPage />);
    await flush(80);
    expect(container.textContent).toContain('My Orders');
    expect(container.textContent).toContain('#TAP-2026-8012');
    expect(container.textContent).toContain('Shipped — Arriving soon');
    expect(container.textContent).toContain('None');
    expect(container.textContent).not.toContain('not_applicable');

    renderRoute('/orders/ord-1/track', <OrderTrackingPage />);
    await flush(80);
    expect(container.textContent).toContain('Order #TAP-2026-8012');
    expect(container.textContent).toContain('Order confirmed');
    expect(container.textContent).toContain('View tax invoice');

    renderRoute('/orders/ord-1/confirmation', <OrderConfirmationPage />);
    await flush(80);
    expect(container.textContent).toContain('Order placed');
    expect(container.textContent).toContain('#TAP-2026-8012');
    expect(container.textContent).toContain('Set up my digital profile');
  });

  it('renders DashboardShopPage with real products and filters', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u1', name: 'Webzio Tech', email: 'contact@webzio.in', systemRole: 'user', accountType: 'personal' },
          session: { token: 't', expiresAt: '2099-01-01' },
        };
      }
      if (url === '/api/v1/products') {
        return [
          { id: 'p1', name: 'PVC NFC Card — Black', slug: 'pvc-black', material: 'pvc', basePrice: 1499, isActive: true },
          { id: 'p2', name: 'Metal NFC Card — Silver', slug: 'metal-silver', material: 'metal', basePrice: 2499, isActive: false },
        ];
      }
      if (url === '/api/v1/notifications') return [];
      return null;
    });

    renderRoute('/dashboard/nfc-shop', <DashboardShopPage />);
    await flush(80);
    expect(container.textContent).toContain('Purchase NFC Cards');
    expect(container.textContent).toContain('PVC NFC Card — Black');
    expect(container.textContent).toContain('Metal NFC Card — Silver');
    expect(container.textContent).toContain('In stock');
    expect(container.textContent).toContain('Out of stock');
  });
});
