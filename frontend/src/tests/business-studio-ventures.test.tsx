import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ProfileRenderer } from '../components/templates/ProfileRenderer';
import { VenturesSection } from '../components/profile/VenturesSection';
import {
  ImageUploadField,
  isValidImageUrl,
  copyTextToClipboard,
} from '../components/builder/ImageUploadField';

describe('Business Profile Studio: Venture Preview, Published Profile & Image Link UX', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sampleBusinesses = [
    {
      id: 'biz-1',
      companyName: 'Essar Logistics',
      roleTitle: 'Managing Director',
      description: 'Nationwide cold-chain and freight distribution.',
      address: 'Kozhikode, Kerala',
      websiteUrl: 'https://essar-logistics.example',
      logoUrl: 'https://cdn.example.com/essar-logo.png',
    },
    {
      id: 'biz-2',
      companyName: 'Essar Retail',
      roleTitle: 'Partner',
      description: '',
      address: '',
      websiteUrl: 'https://essar-retail.example',
      logoUrl: '',
    },
  ];

  it('renders venture short description and location in both live smartphone preview and published DarkPremium business profile', () => {
    const baseProfile = {
      id: 'prof_biz_1',
      slug: 'essar-enterprises',
      displayName: 'ESSAR ENTERPRISES',
      profileType: 'business' as const,
      templateId: 'dark-premium',
      businesses: sampleBusinesses,
    };

    const previewHtml = renderToString(
      <ProfileRenderer profile={{ ...baseProfile, isEmbedded: true }} />,
    );
    const publishedHtml = renderToString(
      <ProfileRenderer profile={{ ...baseProfile, isEmbedded: false }} />,
    );

    for (const html of [previewHtml, publishedHtml]) {
      expect(html).toContain('Essar Logistics');
      expect(html).toContain('Nationwide cold-chain and freight distribution.');
      expect(html).toContain('Kozhikode, Kerala');
      expect(html).toContain('venture-desc');
      expect(html).toContain('venture-location');
      expect(html).toContain('https://cdn.example.com/essar-logo.png');
      // Second venture has empty description/location — should still render name without empty blocks
      expect(html).toContain('Essar Retail');
    }
  });

  it('renders multiple ventures with description, location, and logo in VenturesSection', () => {
    const html = renderToString(
      <VenturesSection businesses={sampleBusinesses} variant="corporate" />,
    );
    expect(html).toContain('Essar Logistics');
    expect(html).toContain('Nationwide cold-chain and freight distribution.');
    expect(html).toContain('Kozhikode, Kerala');
    expect(html).toContain('https://cdn.example.com/essar-logo.png');
    expect(html).toContain('Essar Retail');
  });

  it('validates image URLs, renders full-width URL input with Copy Link button, and handles clipboard copy', async () => {
    expect(isValidImageUrl('https://cdn.example.com/logo.png')).toBe(true);
    expect(isValidImageUrl('/api/v1/uploads/file/abc.png')).toBe(true);
    expect(isValidImageUrl('blob:http://localhost:5173/1234')).toBe(false);
    expect(isValidImageUrl('javascript:alert(1)')).toBe(false);
    expect(isValidImageUrl('not-a-url')).toBe(false);

    const html = renderToString(
      <ImageUploadField
        label="Company Logo"
        value="https://cdn.example.com/very-long-company-logo-path.png"
        onChange={vi.fn()}
        compact
      />,
    );
    expect(html).toContain('Copy Link');
    expect(html).toContain('https://cdn.example.com/very-long-company-logo-path.png');
    expect(html).toContain('flex-1 min-w-0');

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis, 'navigator', {
      value: { clipboard: { writeText } },
      configurable: true,
    });
    await copyTextToClipboard('https://cdn.example.com/logo.png');
    expect(writeText).toHaveBeenCalledWith('https://cdn.example.com/logo.png');

    writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
    await expect(copyTextToClipboard('https://cdn.example.com/logo.png')).rejects.toThrow(
      'Clipboard denied',
    );
  });
});
