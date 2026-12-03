import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersonalNfcUrlBanner } from '../components/user/PersonalNfcUrlBanner';

describe('PersonalNfcUrlBanner', () => {
  it('renders permanent Taptch URL and Copy button for personal accounts', () => {
    const qc = new QueryClient();
    qc.setQueryData(['personal-nfc-url'], {
      accountType: 'personal',
      token: 'k8m2p9x4',
      url: 'https://taptch.com/k8m2p9x4',
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <PersonalNfcUrlBanner />
      </QueryClientProvider>,
    );

    expect(html).toContain('Your Taptch URL');
    expect(html).toContain('https://taptch.com/k8m2p9x4');
    expect(html).toContain('Copy');
    expect(html).toContain('One link for all your cards. Every tap opens your currently active profile.');
  });

  it('renders nothing for business accounts', () => {
    const qc = new QueryClient();
    qc.setQueryData(['personal-nfc-url'], {
      accountType: 'business',
      token: null,
      url: null,
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <PersonalNfcUrlBanner />
      </QueryClientProvider>,
    );

    expect(html).toBe('');
  });
});
