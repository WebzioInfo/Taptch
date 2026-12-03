import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getOwnerNfcUrl, resolveAdminCardUrl } from '../lib/card-url';
import { AdminCardsPage } from '../pages/admin/AdminCardsPage';
import { CardDetailModal } from '../pages/admin/cards/CardDetailModal';

vi.mock('../hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    can: () => true,
  }),
}));

describe('Admin NFC Cards owner-level URL & active-profile alignment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolveAdminCardUrl returns the same owner URL for all personal cards of the same owner', () => {
    const cardA = {
      id: 'c1',
      cardCode: 'TAP-2026-7594',
      organizationId: null,
      ownerAccountType: 'personal',
      ownerNfcUrlCode: 'qfazjfca',
      nfcUrl: 'https://taptch.com/qfazjfca',
    };
    const cardB = {
      id: 'c2',
      cardCode: 'TAP-2026-4273',
      organizationId: null,
      ownerAccountType: 'personal',
      ownerNfcUrlCode: 'qfazjfca',
      nfcUrl: 'https://taptch.com/qfazjfca',
    };
    const bizCard = {
      id: 'c3',
      cardCode: 'BIZ-2026-1001',
      organizationId: 'org-1',
      ownerAccountType: 'business',
      ownerNfcUrlCode: 'ignored',
      nfcUrl: 'https://taptch.com/BIZ-2026-1001',
    };

    expect(getOwnerNfcUrl({ nfcUrlCode: 'qfazjfca' })).toMatch(/\/qfazjfca$/);
    expect(resolveAdminCardUrl(cardA)).toBe(resolveAdminCardUrl(cardB));
    expect(resolveAdminCardUrl(cardA)).toMatch(/\/qfazjfca$/);
    expect(resolveAdminCardUrl(bizCard)).toMatch(/\/BIZ-2026-1001$/);
  });

  it('AdminCardsPage renders Owner URL, active profile, and Active / No active profile status for personal cards', () => {
    const qc = new QueryClient();
    qc.setQueryData(
      ['admin-cards', '', 'ALL', 'ALL', 'ALL', '', 1],
      {
        items: [
          {
            id: 'c1',
            cardCode: 'TAP-2026-7594',
            productId: 'prod-1',
            productName: 'Matte Black NFC Card',
            variantName: 'Black',
            material: 'metal',
            status: 'ACTIVE',
            profileId: null,
            profileName: null,
            profileSlug: null,
            ownerId: 'u1',
            ownerName: 'Alex Morgan',
            ownerEmail: 'alex@example.com',
            organizationId: null,
            ownerAccountType: 'personal',
            ownerNfcUrlCode: 'qfazjfca',
            ownerActiveProfile: {
              id: 'p1',
              name: 'Alex Live',
              slug: 'alex-live',
              type: 'personal',
              status: 'PUBLISHED',
            },
            orderId: 'ord-1',
            orderNumber: 'ORD-1001',
            nfcUrl: 'https://taptch.com/qfazjfca',
            redirectToken: 'TAP-2026-7594',
            tapCount: 4,
            lastTappedAt: null,
            assignedAt: null,
            createdAt: '2026-12-01T00:00:00.000Z',
          },
          {
            id: 'c2',
            cardCode: 'TAP-2026-4273',
            productId: 'prod-1',
            productName: 'Matte Black NFC Card',
            variantName: 'Black',
            material: 'metal',
            status: 'NO_ACTIVE_PROFILE',
            profileId: null,
            profileName: null,
            profileSlug: null,
            ownerId: 'u2',
            ownerName: 'Sam Lee',
            ownerEmail: 'sam@example.com',
            organizationId: null,
            ownerAccountType: 'personal',
            ownerNfcUrlCode: 'samtoken',
            ownerActiveProfile: null,
            orderId: 'ord-2',
            orderNumber: 'ORD-1002',
            nfcUrl: 'https://taptch.com/samtoken',
            redirectToken: 'TAP-2026-4273',
            tapCount: 0,
            lastTappedAt: null,
            assignedAt: null,
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        ],
        total: 2,
        page: 1,
        pageSize: 20,
      },
    );

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AdminCardsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('TAP-2026-7594');
    expect(html).toContain('Owner URL: /qfazjfca');
    expect(html).toContain('Alex Live');
    expect(html).toContain('Active');
    expect(html).toContain('No active profile');
    expect(html).toContain('Has active profile');
    // Neither personal card row should render an "Unassigned" status pill or cell
    expect(html).not.toContain('>Unassigned</span>');
    expect(html).not.toContain('>Unassigned<div');
  });

  it('CardDetailModal renders Owner Taptch URL, Card ID, and read-only Active profile without Assign Profile for personal cards', () => {
    const qc = new QueryClient();
    const card = {
      id: 'c1',
      cardCode: 'yafg6m01z6',
      productId: 'prod-1',
      productName: 'Matte Black NFC Card',
      variantName: 'Black',
      material: 'metal',
      status: 'ACTIVE',
      profileId: null,
      profileName: null,
      profileSlug: null,
      ownerId: 'u1',
      ownerName: 'Alex Morgan',
      ownerEmail: 'alex@example.com',
      organizationId: null,
      ownerAccountType: 'personal',
      ownerNfcUrlCode: 'qfazjfca',
      ownerActiveProfile: {
        id: 'p1',
        name: 'Alex Live',
        slug: 'alex-live',
        type: 'personal',
        status: 'PUBLISHED',
      },
      orderId: 'ord-1',
      orderNumber: 'ORD-1001',
      nfcUrl: 'https://taptch.com/qfazjfca',
      redirectToken: 'yafg6m01z6',
      tapCount: 4,
      lastTappedAt: null,
      assignedAt: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    };

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CardDetailModal
            card={card}
            canManage={true}
            onClose={() => {}}
            onOpenQr={() => {}}
            onMutated={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('Card ID');
    expect(html).toContain('yafg6m01z6');
    expect(html).toContain("Owner&#x27;s Taptch URL");
    expect(html).toContain('/qfazjfca');
    expect(html).toContain('Shared by all of this owner&#x27;s cards.');
    expect(html).toContain('Active profile: Alex Live');
    expect(html).not.toContain('Assign Profile');
    expect(html).not.toContain('Not assigned to any profile');
  });
});
