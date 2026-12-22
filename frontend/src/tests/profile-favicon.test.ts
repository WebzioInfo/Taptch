// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_FAVICON_URL,
  resolveProfileFaviconUrl,
  toFaviconImageUrl,
  applyDocumentFavicon,
} from '../lib/profileFavicon';

describe('Dynamic Profile Favicon Utility', () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />';
  });

  it('prefers custom favicon over logo and avatar', () => {
    const url = resolveProfileFaviconUrl({
      slug: 'hussain',
      profileType: 'personal',
      faviconUrl: 'https://cdn.example.com/custom-fav.png',
      logoUrl: 'https://cdn.example.com/logo.png',
      avatarUrl: 'https://cdn.example.com/avatar.png',
    });
    expect(url).toBe('https://cdn.example.com/custom-fav.png');
  });

  it('uses company logo for business profiles', () => {
    const url = resolveProfileFaviconUrl({
      slug: 'webzio',
      profileType: 'business',
      company: { logoUrl: 'https://res.cloudinary.com/demo/image/upload/v1/webzio-logo.png' },
      avatarUrl: 'https://res.cloudinary.com/demo/image/upload/v1/avatar.png',
    });
    expect(url).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_fill,w_64,h_64,f_png,q_auto/v1/webzio-logo.png',
    );
  });

  it('falls back to profile avatar when no logo exists', () => {
    const url = resolveProfileFaviconUrl({
      slug: 'sanoof',
      profileType: 'personal',
      avatarUrl: 'https://res.cloudinary.com/demo/image/upload/v1/sanoof.jpg',
    });
    expect(url).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_fill,w_64,h_64,f_png,q_auto/v1/sanoof.jpg',
    );
  });

  it('falls back to default Taptch favicon when no images exist or URL is invalid', () => {
    expect(resolveProfileFaviconUrl({ slug: 'empty' })).toBe(DEFAULT_FAVICON_URL);
    expect(resolveProfileFaviconUrl({ avatarUrl: 'javascript:alert(1)' })).toBe(DEFAULT_FAVICON_URL);
  });

  it('does not duplicate Cloudinary transforms', () => {
    const already =
      'https://res.cloudinary.com/demo/image/upload/c_fill,w_64,h_64,f_png,q_auto/v1/logo.png';
    expect(toFaviconImageUrl(already)).toBe(already);
  });

  it('replaces document icon link and restores default on cleanup', () => {
    const cleanup = applyDocumentFavicon('https://res.cloudinary.com/demo/image/upload/c_fill,w_64,h_64,f_png,q_auto/v1/hussain.png');
    const icons = document.head.querySelectorAll('link[rel="icon"]');
    expect(icons.length).toBe(1);
    expect(icons[0].getAttribute('href')).toContain('hussain.png');
    expect(icons[0].getAttribute('type')).toBe('image/png');

    cleanup();
    const restored = document.head.querySelectorAll('link[rel="icon"]');
    expect(restored.length).toBe(1);
    expect(restored[0].getAttribute('href')).toBe(DEFAULT_FAVICON_URL);
  });
});
