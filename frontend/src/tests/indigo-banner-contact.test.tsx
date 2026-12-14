// @vitest-environment jsdom
import React, { act } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { IndigoBannerTemplate } from '../components/templates/layouts/IndigoBannerTemplate';

const noopProps = {
  onDownloadVCard: () => {},
  onOpenExchange: () => {},
  onOpenQr: () => {},
  copiedUrl: false,
  onCopyLink: () => {},
};

describe('IndigoBannerTemplate — Direct Contact full-width rows', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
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

  it('renders full-width non-truncated rows with accessible labels, links, and non-link location', () => {
    const longEmail = 'alexandria.morgan.long.address@enterprise-domain.example.com';
    const longSite = 'https://portfolio.alexmorgan-studio.example.com/work/';
    const longLocation = '221B Baker Street, Marylebone, London, United Kingdom NW1 6XE';

    act(() => {
      root.render(
        <IndigoBannerTemplate
          {...noopProps}
          profile={{
            id: 'p-1',
            slug: 'alex',
            displayName: 'Alex Morgan',
            phone: '+44 20 7946 0958',
            email: longEmail,
            website: longSite,
            location: longLocation,
            templateId: 'indigo-banner',
          } as any}
        />,
      );
    });

    const text = container.textContent || '';
    expect(text).toContain('+44 20 7946 0958');
    expect(text).toContain(longEmail);
    expect(text).toContain('portfolio.alexmorgan-studio.example.com/work');
    expect(text).toContain(longLocation);

    const allLinks = Array.from(container.querySelectorAll('a'));
    const callLink = allLinks.find((a) => a.getAttribute('aria-label') === 'Call +44 20 7946 0958');
    const emailLink = allLinks.find((a) => a.getAttribute('aria-label') === `Email ${longEmail}`);
    const webLink = allLinks.find(
      (a) =>
        a.getAttribute('aria-label') ===
        'Open website portfolio.alexmorgan-studio.example.com/work',
    );
    expect(callLink?.getAttribute('href')).toBe('tel:+44 20 7946 0958');
    expect(emailLink?.getAttribute('href')).toBe(`mailto:${longEmail}`);
    expect(webLink?.getAttribute('target')).toBe('_blank');
    expect(webLink?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('hides Direct Contact section when no contact fields are provided', () => {
    act(() => {
      root.render(
        <IndigoBannerTemplate
          {...noopProps}
          profile={{
            id: 'p-2',
            slug: 'empty',
            displayName: 'Minimal User',
            templateId: 'indigo-banner',
          } as any}
        />,
      );
    });

    expect(container.textContent).not.toContain('Direct Contact');
  });

  it('renders a working Share profile button in the action bar (native share or copy link fallback)', async () => {
    const onCopyLink = vi.fn();

    act(() => {
      root.render(
        <IndigoBannerTemplate
          {...noopProps}
          onCopyLink={onCopyLink}
          profile={{
            id: 'p-3',
            slug: 'alex-morgan',
            displayName: 'Alex Morgan',
            headline: 'Creative Director',
            templateId: 'indigo-banner',
          } as any}
        />,
      );
    });

    const shareBtn = container.querySelector('button[aria-label="Share profile"]') as HTMLButtonElement | null;
    expect(shareBtn).toBeTruthy();

    await act(async () => {
      shareBtn?.click();
    });

    expect(onCopyLink).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Profile link copied to clipboard');

    const shareSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: shareSpy,
    });

    await act(async () => {
      shareBtn?.click();
    });

    expect(shareSpy).toHaveBeenCalledWith({
      title: 'Alex Morgan',
      text: 'Alex Morgan — Creative Director',
      url: `${window.location.origin}/alex-morgan`,
    });

    delete (navigator as { share?: unknown }).share;
  });
});
