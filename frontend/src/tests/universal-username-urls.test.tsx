// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { getPublicProfileUrl, buildProfileUrl } from '../lib/card-url';
import { NfcResolvePage } from '../pages/NfcResolvePage';
import { ApiClient } from '../services/api';

vi.mock('../services/api', () => ({
  ApiClient: {
    get: vi.fn(),
  },
}));

vi.mock('../pages/PublicProfilePage', () => ({
  PublicProfilePage: ({ slugOverride }: { slugOverride?: string }) => (
    <div data-testid="public-profile-page">Profile:{slugOverride}</div>
  ),
}));

function LegacyProfileRedirect() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  if (!slug) return <Navigate to="/" replace />;
  return (
    <Navigate
      to={`/${encodeURIComponent(slug)}${location.search}${location.hash}`}
      replace
    />
  );
}

function LocationEcho() {
  const loc = useLocation();
  return <div data-testid="location-echo">{loc.pathname + loc.search}</div>;
}

describe('Universal Username URLs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('builds universal /{username} URLs without /p/ or /b/ prefixes for both personal and business', () => {
    expect(getPublicProfileUrl('sanoof')).toMatch(/\/sanoof$/);
    expect(getPublicProfileUrl('sanoof')).not.toContain('/p/');
    expect(getPublicProfileUrl('sanoof')).not.toContain('/b/');

    expect(buildProfileUrl({ slug: 'sanoof', profileType: 'personal' })).toMatch(/\/sanoof$/);
    expect(buildProfileUrl({ slug: 'webzio', profileType: 'business' })).toMatch(/\/webzio$/);
    expect(buildProfileUrl({ slug: 'webzio', profileType: 'business' })).not.toContain('/b/');
  });

  it('NfcResolvePage renders PublicProfilePage in-place when already at /{username} (no redirect loop)', async () => {
    window.history.replaceState({}, '', '/sanoof');
    vi.mocked(ApiClient.get).mockResolvedValueOnce({
      status: 'active',
      destinationType: 'profile',
      destinationUrl: '/sanoof',
      profileSlug: 'sanoof',
    });

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/sanoof']}>
          <Routes>
            <Route path="/:cardId" element={<NfcResolvePage />} />
          </Routes>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    const el = container.querySelector('[data-testid="public-profile-page"]');
    expect(el?.textContent).toBe('Profile:sanoof');

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('Legacy /p/:slug and /b/:slug routes redirect to /:slug preserving query params', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/b/webzio?utm_source=qr&ref=card1']}>
          <Routes>
            <Route path="/p/:slug" element={<LegacyProfileRedirect />} />
            <Route path="/b/:slug" element={<LegacyProfileRedirect />} />
            <Route path="/:cardId" element={<LocationEcho />} />
          </Routes>
        </MemoryRouter>,
      );
    });

    const el = container.querySelector('[data-testid="location-echo"]');
    expect(el?.textContent).toBe('/webzio?utm_source=qr&ref=card1');

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
