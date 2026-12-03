// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CompanyPage } from '../pages/dashboard/CompanyPage';
import { ApiClient } from '../services/api';
import {
  normalizeHttpUrl,
  normalizePhoneToE164,
  validateEmployeeSlug,
  validateGstNumber,
  validateHexColor,
  validatePincode,
} from '../lib/business-validation';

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

describe('CompanyPage & Business Validation', () => {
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

  it('renders loading skeleton until API responds, then displays company fields', async () => {
    let resolveApi!: (val: any) => void;
    vi.spyOn(ApiClient, 'get').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveApi = resolve;
        }),
    );

    renderWithQuery(<CompanyPage />);
    expect(container.querySelector('[data-testid="company-loading-skeleton"]')).toBeTruthy();

    await act(async () => {
      resolveApi({
        company: {
          id: 'cmp_1',
          name: 'Acme Technologies',
          tagline: 'Smart Cards',
          industry: 'Tech',
          brandColor: '#111827',
          country: 'India',
          businessHours: [],
          socialLinks: [],
        },
        branches: [],
        ventures: [],
        catalogueItems: [],
      });
    });
    await flush();

    expect(container.textContent).toContain('Company Profile');
    const nameInput = container.querySelector('#cmp-name') as HTMLInputElement;
    expect(nameInput?.value).toBe('Acme Technologies');

    // Switch to Branches tab, add a branch locally, and click Save Company Details -> sends full payload via PUT /api/v1/company
    const branchesTab = Array.from(container.querySelectorAll('nav button')).find((b) =>
      b.textContent?.includes('Branches'),
    );
    expect(branchesTab).toBeTruthy();
    await act(async () => {
      (branchesTab as HTMLButtonElement).click();
    });

    const branchNameInput = container.querySelector('input[placeholder="Branch Name *"]') as HTMLInputElement;
    expect(branchNameInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
      setter.call(branchNameInput, 'Bengaluru HQ');
      branchNameInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const addBranchBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Add Branch'),
    );
    expect(addBranchBtn).toBeTruthy();
    await act(async () => {
      addBranchBtn!.click();
    });
    expect(container.textContent).toContain('Branches (1/20)');

    const putSpy = vi.spyOn(ApiClient, 'put').mockResolvedValueOnce({
      company: {
        id: 'cmp_1',
        name: 'Acme Technologies',
        tagline: 'Smart Cards',
        industry: 'Tech',
        brandColor: '#111827',
        country: 'India',
        businessHours: [],
        socialLinks: [],
      },
      branches: [{ id: 'cbr_saved_1', name: 'Bengaluru HQ' }],
      ventures: [],
      catalogueItems: [],
    });

    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save Company Details'),
    );
    expect(saveBtn).toBeTruthy();
    await act(async () => {
      saveBtn!.click();
    });
    await flush();

    expect(putSpy).toHaveBeenCalledWith(
      '/api/v1/company',
      expect.objectContaining({
        name: 'Acme Technologies',
        branches: [expect.objectContaining({ name: 'Bengaluru HQ' })],
      }),
    );
    expect(container.textContent).toContain('Saved.');
  });

  it('mirrors server validation rules for phone, GST, URL, pincode, hex color, and slug', () => {
    expect(normalizePhoneToE164('9876543210')).toEqual({ ok: true, value: '+919876543210' });
    expect(validateGstNumber('29ABCDE1234F1Z5')).toBeNull();
    expect(validateGstNumber('BAD')).not.toBeNull();
    expect(normalizeHttpUrl('javascript:alert(1)').ok).toBe(false);
    expect(validatePincode('560001')).toBeNull();
    expect((validatePincode('123') || '').length).toBeGreaterThan(0);
    expect(validateHexColor('#AABBCC')).toBeNull();
    expect(validateHexColor('AABBCC')).not.toBeNull();
    expect(validateEmployeeSlug('admin')).not.toBeNull();
    expect(validateEmployeeSlug('priya-nair')).toBeNull();
  });
});
