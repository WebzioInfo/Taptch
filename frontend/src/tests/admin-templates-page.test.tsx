// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminTemplatesPage } from '../pages/admin/AdminTemplatesPage';
import { AdminTemplatePreviewModal } from '../components/admin/AdminTemplatePreviewModal';
import { TemplateStudioModal } from '../components/admin/TemplateStudioModal';
import { CustomHtmlTemplateRenderer } from '../components/templates/CustomHtmlTemplateRenderer';
import { ApiClient } from '../services/api';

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

describe('Admin Template Management Dashboard & CustomHtmlTemplateRenderer', () => {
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

  it('renders dashboard stats, template table, and opens Create New Template modal', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValueOnce({
      items: [
        {
          id: 'tpl-exec-1',
          name: 'Executive Noir HTML',
          slug: 'executive-noir-html',
          description: 'Custom HTML+CSS executive layout',
          category: 'luxury',
          templateType: 'BUSINESS',
          supportedProfileTypes: ['business'],
          thumbnailUrl: '',
          status: 'PUBLISHED',
          isActive: true,
          templateSource: 'custom_html',
          currentVersion: 2,
          publishedVersion: 2,
          usageCount: 3,
          createdAt: '2026-11-29T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      stats: {
        total: 3,
        active: 2,
        inactive: 0,
        draft: 1,
        personal: 2,
        business: 2,
      },
    });

    renderWithQuery(<AdminTemplatesPage />);
    await flush();

    expect(container.textContent).toContain('Profile Templates');
    expect(container.textContent).toContain('Total Templates');
    expect(container.textContent).toContain('Executive Noir HTML');
    expect(container.textContent).toContain('v2');
    expect(container.textContent).toContain('3 profiles');

    const createBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Create New Template'),
    );
    expect(createBtn).toBeTruthy();

    act(() => {
      createBtn!.click();
    });
    await flush();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Create New Profile Template');
    expect(dialog?.textContent).toContain('Upload .html');
    expect(dialog?.textContent).toContain('Upload .css');
  });

  it('renders CustomHtmlTemplateRenderer with real profile data and escapes XSS safely', () => {
    act(() => {
      root.render(
        <CustomHtmlTemplateRenderer
          compiledPackage={{
            sanitizedHtml:
              '<div class="card"><h1>{{displayName}}</h1>{{#each ventures}}<span>{{companyName}}</span>{{/each}}</div>',
            scopedCss: '.taptch-tpl-root .card { color: #fff; }',
            rawCss: '.card { color: #fff; }',
            detectedBindings: ['displayName', 'ventures'],
            warnings: [],
            compiledAt: '2026-11-30T10:00:00.000Z',
          }}
          profile={{
            displayName: 'Aarav <script>alert(1)</script>',
            businesses: [{ companyName: 'Essar Ventures' }],
          }}
        />,
      );
    });

    const host = container.querySelector('[data-custom-template]');
    expect(host).toBeTruthy();
    const content = host?.shadowRoot ? host.shadowRoot.innerHTML : host?.innerHTML || '';
    expect(content).toContain('Aarav &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(content).toContain('Essar Ventures');
    expect(content).not.toContain('<script>alert(1)</script>');
  });

  it('keeps Desktop Preview mobile-sized (390px) and centered instead of stretching full width', async () => {
    act(() => {
      root.render(
        <AdminTemplatePreviewModal
          open={true}
          onClose={() => {}}
          template={{
            id: 'tpl-1',
            name: 'Mobile Card',
            slug: 'mobile-card',
            description: 'Desc',
            category: 'luxury',
            templateType: 'PERSONAL',
            supportedProfileTypes: ['personal'],
            thumbnailUrl: '',
            status: 'PUBLISHED',
            isActive: true,
            templateSource: 'custom_html',
            compiledPackage: {
              sanitizedHtml: '<div class="card">{{displayName}}</div>',
              scopedCss: '.taptch-tpl-root .card { color: #fff; }',
              rawCss: '.card { color: #fff; }',
              detectedBindings: ['displayName'],
              warnings: [],
              compiledAt: '2026-11-30T10:00:00.000Z',
            },
          }}
        />,
      );
    });
    await flush();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();

    const desktopBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Desktop'),
    );
    expect(desktopBtn).toBeTruthy();
    act(() => {
      desktopBtn!.click();
    });
    await flush();

    const iframe = dialog!.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.className).toContain('w-[390px]');
    expect(iframe?.className).not.toContain('w-full');
  });

  it('allows saving template information independently without requiring HTML or CSS', async () => {
    const patchSpy = vi.spyOn(ApiClient, 'patch').mockResolvedValueOnce({ id: 'tpl-meta-1' });
    const onSaved = vi.fn();

    act(() => {
      root.render(
        <TemplateStudioModal
          open={true}
          onClose={() => {}}
          onSaved={onSaved}
          editingTemplate={{
            id: 'tpl-meta-1',
            name: 'Old Name',
            slug: 'old-name',
            description: 'Old desc',
            category: 'luxury',
            templateType: 'PERSONAL',
            supportedProfileTypes: ['personal'],
            thumbnailUrl: '',
            status: 'PUBLISHED',
            isActive: true,
            templateSource: 'builtin',
            htmlContent: null,
            cssContent: null,
          }}
        />,
      );
    });
    await flush();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Edit Template Design');
    expect(dialog?.textContent).toContain('Save Information');

    const saveInfoBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save Information'),
    );
    expect(saveInfoBtn).toBeTruthy();
    act(() => {
      saveInfoBtn!.click();
    });
    await flush();

    expect(patchSpy).toHaveBeenCalledWith(
      '/api/v1/admin/templates/tpl-meta-1',
      expect.not.objectContaining({ htmlContent: expect.anything(), cssContent: expect.anything() }),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('renders 4-block palette swatches instead of thumbnail photos in AdminTemplatesPage rows, and neutral empty swatch when palette data is missing', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValueOnce({
      items: [
        {
          id: 'cinematic-noir',
          name: 'Cinematic Digital Profile',
          slug: 'cinematic-noir',
          description: 'Dark editorial portrait profile',
          category: 'luxury',
          templateType: 'PERSONAL',
          supportedProfileTypes: ['personal'],
          thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d',
          status: 'PUBLISHED',
          isActive: true,
          templateSource: 'builtin',
          currentVersion: 1,
          publishedVersion: 1,
          usageCount: 1,
          createdAt: '2026-11-29T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
        {
          id: 'indigo-banner',
          name: 'Indigo Banner',
          slug: 'indigo-banner',
          description: 'Crisp white card with indigo banner',
          category: 'corporate',
          templateType: 'PERSONAL',
          supportedProfileTypes: ['personal'],
          thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d',
          status: 'PUBLISHED',
          isActive: true,
          templateSource: 'builtin',
          currentVersion: 1,
          publishedVersion: 1,
          usageCount: 0,
          createdAt: '2026-11-29T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
        {
          id: 'custom-no-palette',
          name: 'Custom No Palette',
          slug: 'custom-no-palette',
          description: 'Custom template without palette',
          category: 'minimal',
          templateType: 'BUSINESS',
          supportedProfileTypes: ['business'],
          thumbnailUrl: '',
          status: 'DRAFT',
          isActive: false,
          templateSource: 'custom_html',
          currentVersion: 1,
          publishedVersion: null,
          usageCount: 0,
          createdAt: '2026-11-29T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
      ],
      total: 3,
      page: 1,
      pageSize: 20,
      stats: { total: 3, active: 2, inactive: 0, draft: 1, personal: 2, business: 1 },
    });

    renderWithQuery(<AdminTemplatesPage />);
    await flush();

    // No person photos or thumbnail <img> tags in table rows
    expect(container.querySelectorAll('table img').length).toBe(0);

    // 2 palette swatches (cinematic-noir, indigo-banner) + 1 neutral empty swatch (custom-no-palette) in desktop table
    const swatches = container.querySelectorAll('table [data-testid="template-palette-swatch"]');
    const emptySwatches = container.querySelectorAll('table [data-testid="template-palette-swatch-empty"]');
    expect(swatches.length).toBe(2);
    expect(emptySwatches.length).toBe(1);
    expect(swatches[0].textContent).toContain('Aa');
    expect(swatches[1].textContent).toContain('Aa');
  });
});
