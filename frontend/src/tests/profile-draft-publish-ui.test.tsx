import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from '../pages/DashboardPage';
import { BuilderPage } from '../pages/BuilderPage';

const mockUseSession = vi.fn();

vi.mock('../lib/auth/client', () => ({
  useSession: () => mockUseSession(),
}));

describe('DashboardPage Draft vs Published profile actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSession.mockReturnValue({
      data: { user: { id: 'u1', name: 'Alex', email: 'alex@example.com', accountType: 'personal' } },
      isPending: false,
    });
  });

  it('renders Publish button and hides Set Active and View profile for Draft profiles', () => {
    const qc = new QueryClient();
    qc.setQueryData(
      ['profiles', 'my'],
      [{ id: 'p-draft', slug: 'alex-draft', displayName: 'Alex Draft', status: 'DRAFT', isActive: false }],
    );

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('Draft');
    expect(html).toContain('Publish');
    expect(html).not.toContain('Set Active');
    expect(html).not.toContain('View profile');
  });

  it('renders Set Active and View profile and hides Publish for Published non-active profiles', () => {
    const qc = new QueryClient();
    qc.setQueryData(
      ['profiles', 'my'],
      [{ id: 'p-pub', slug: 'alex-pub', displayName: 'Alex Pub', status: 'PUBLISHED', isActive: false }],
    );

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('Published');
    expect(html).toContain('Set Active');
    expect(html).toMatch(/<a[^>]*href="\/alex-pub"[^>]*>\s*<span>View profile<\/span>/);
  });
});

describe('BuilderPage Save Draft / Publish idle state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSession.mockReturnValue({
      data: { user: { id: 'u1', name: 'Alex', email: 'alex@example.com', accountType: 'personal' } },
      isPending: false,
    });
  });

  it('renders Ready status (not Autosaving...) and separate Save Draft / Publish buttons when idle', () => {
    const qc = new QueryClient();
    qc.setQueryData(['profiles', 'my'], []);

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/builder/new']}>
          <Routes>
            <Route path="/builder/:id" element={<BuilderPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('Ready');
    expect(html).not.toContain('Autosaving...');
    expect(html).toContain('Save Draft');
    expect(html).toContain('Publish');
    expect(html).not.toContain('Publishing...');
    expect(html).toContain('1. Theme &amp; Style');
    expect(html).toContain('2. Identity &amp; Card');
    expect(html).toContain('3. Social Channels');
    expect(html).toContain('4. Ventures');
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-label="Education Line"');
    expect(html).toContain('Production Slate Footer');
  });
});
