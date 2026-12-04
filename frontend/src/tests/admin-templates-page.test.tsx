// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminTemplatesPage } from '../pages/admin/AdminTemplatesPage';
import { TemplatePreviewModal } from '../components/admin/templates/TemplatePreviewModal';
import { TemplateWorkspaceModal } from '../components/admin/templates/TemplateWorkspaceModal';
import {
  DeleteTemplateModal,
  DisableTemplateModal,
} from '../components/admin/templates/TemplateConfirmModals';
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
    await new Promise((r) => setTimeout(r, 30));
  });
}

describe('Admin Template Management Dashboard & Stitch Workspace', () => {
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

  it('renders stats strip, template table, and opens Create New Template workspace', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/admin/templates/preview-context')) {
        return {
          personal: { displayName: 'Preview Member', headline: 'Director', socialLinks: [] },
          business: { displayName: 'Preview Co', headline: 'Studio', socialLinks: [] },
        };
      }
      return {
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
            tags: ['luxury'],
            status: 'PUBLISHED',
            isActive: true,
            templateSource: 'custom_html',
            currentVersion: 1,
            publishedVersion: 1,
            usageCount: 3,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        total: 1,
        page: 1,
        pageSize: 10,
        stats: { total: 1, active: 1, inactive: 0, draft: 0, personal: 0, business: 1 },
      };
    });

    renderWithQuery(<AdminTemplatesPage />);
    await flush();

    expect(container.textContent).toContain('Profile Templates');
    expect(container.textContent).toContain('Executive Noir HTML');
    expect(container.textContent).toContain('3 profiles');

    const createBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Create New Template'),
    );
    expect(createBtn).toBeTruthy();

    act(() => {
      createBtn?.click();
    });
    await flush();

    expect(document.body.textContent).toContain('Save as Draft');
    expect(document.body.textContent).toContain('Save & Publish');
  });

  it('renders DeleteTemplateModal blocked state when profiles use template', async () => {
    renderWithQuery(
      <DeleteTemplateModal
        target={{
          id: 'tpl-in-use',
          name: 'In Use Layout',
          slug: 'in-use-layout',
          description: 'Used layout',
          category: 'minimal',
          templateType: 'PERSONAL',
          supportedProfileTypes: ['personal'],
          thumbnailUrl: '',
          status: 'PUBLISHED',
          isActive: true,
          templateSource: 'custom_html',
          currentVersion: 1,
          usageCount: 12,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        }}
        isSubmitting={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    await flush();

    expect(document.body.textContent).toContain('Cannot delete: 12 profiles are currently using this template.');
    const deleteBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Delete',
    );
    expect(deleteBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('renders DisableTemplateModal with real profile count', async () => {
    renderWithQuery(
      <DisableTemplateModal
        target={{
          id: 'tpl-active',
          name: 'Active Layout',
          slug: 'active-layout',
          description: 'Active',
          category: 'luxury',
          templateType: 'PERSONAL',
          supportedProfileTypes: ['personal'],
          thumbnailUrl: '',
          status: 'PUBLISHED',
          isActive: true,
          templateSource: 'custom_html',
          currentVersion: 1,
          usageCount: 7,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        }}
        isSubmitting={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    await flush();

    expect(document.body.textContent).toContain('7 active profiles currently use Active Layout');
  });

  it('renders TemplatePreviewModal and TemplateWorkspaceModal without errors', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValue({
      id: 'tpl-1',
      name: 'Sample Custom',
      slug: 'sample-custom',
      description: 'Sample description',
      category: 'luxury',
      templateType: 'PERSONAL',
      supportedProfileTypes: ['personal'],
      thumbnailUrl: '',
      status: 'PUBLISHED',
      isActive: true,
      templateSource: 'custom_html',
      currentVersion: 2,
      publishedVersion: 2,
      versions: [],
    });

    renderWithQuery(
      <>
        <TemplatePreviewModal templateId="tpl-1" onClose={vi.fn()} onEdit={vi.fn()} />
        <TemplateWorkspaceModal open={false} editingTemplateId={null} onClose={vi.fn()} onSaved={vi.fn()} />
      </>,
    );
    await flush();
    expect(document.body.textContent).toContain('Sample Custom');
  });

  it('renders CustomHtmlTemplateRenderer safely', async () => {
    renderWithQuery(
      <CustomHtmlTemplateRenderer
        compiledPackage={{
          sanitizedHtml: '<div><h1>{{displayName}}</h1></div>',
          scopedCss: '',
          rawCss: '',
          detectedBindings: ['displayName'],
          warnings: [],
          compiledAt: new Date().toISOString(),
        }}
        profile={{
          id: 'prof-test',
          slug: 'test-user',
          profileType: 'personal',
          displayName: 'Test User',
          headline: 'Engineer',
          socialLinks: [],
          customFields: {},
        }}
      />,
    );
    await flush();
    const iframe = container.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute('srcdoc') || '').toContain('Test User');
  });
});
