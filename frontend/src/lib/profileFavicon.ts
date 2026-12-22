/**
 * Dynamic Profile-Specific Favicon Utility
 *
 * Priority:
 * 1. Dedicated custom favicon (profile.faviconUrl / profile.customFields.faviconUrl)
 * 2. Company/business logo (for business profiles or when company logo is set)
 * 3. Profile avatar/image
 * 4. Default Taptch favicon fallback
 *
 * Automatically optimizes Cloudinary image URLs to 64x64 square PNG icons
 * while preserving transparency and CDN caching.
 */

export const DEFAULT_FAVICON_URL = '/favicon.ico?v=2';

export interface ProfileFaviconInput {
  slug?: string;
  profileType?: string;
  faviconUrl?: string | null;
  logoUrl?: string | null;
  avatarUrl?: string | null;
  company?: { logoUrl?: string | null } | null;
  businesses?: Array<{ logoUrl?: string | null }> | null;
  customFields?: Record<string, any> | null;
  updatedAt?: string | Date | null;
}

export function isValidImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Transforms a Cloudinary /image/upload/ URL to a square 64x64 PNG favicon
 * without altering non-Cloudinary URLs or breaking existing transforms.
 */
export function toFaviconImageUrl(rawUrl: string): string {
  if (!rawUrl.includes('res.cloudinary.com') || !rawUrl.includes('/image/upload/')) {
    return rawUrl;
  }
  const marker = '/image/upload/';
  const idx = rawUrl.indexOf(marker);
  if (idx === -1) return rawUrl;
  const prefix = rawUrl.slice(0, idx + marker.length);
  const rest = rawUrl.slice(idx + marker.length);
  // Avoid duplicating if our favicon transform is already present
  if (rest.startsWith('c_fill,w_64,h_64,f_png')) {
    return rawUrl;
  }
  return `${prefix}c_fill,w_64,h_64,f_png,q_auto/${rest}`;
}

export function resolveProfileFaviconUrl(profile: ProfileFaviconInput | null | undefined): string {
  if (!profile) return DEFAULT_FAVICON_URL;

  const isBusiness = profile.profileType === 'business';
  const companyLogo =
    profile.company?.logoUrl || profile.businesses?.[0]?.logoUrl || profile.logoUrl || null;
  const customFavicon = profile.faviconUrl || profile.customFields?.faviconUrl || null;

  const candidates = isBusiness
    ? [customFavicon, companyLogo, profile.avatarUrl]
    : [customFavicon, profile.logoUrl, profile.avatarUrl, companyLogo];

  const chosen = candidates.find(isValidImageUrl);
  if (!chosen) return DEFAULT_FAVICON_URL;

  return toFaviconImageUrl(chosen.trim());
}

/**
 * Applies a profile-specific favicon to the document <head> and returns a
 * cleanup function that restores the original default Taptch favicon links.
 */
export function applyDocumentFavicon(faviconUrl: string): () => void {
  if (typeof document === 'undefined') return () => {};

  const head = document.head;
  const existingIcons = Array.from(
    head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]'),
  );

  const snapshot = existingIcons.map((el) => ({
    rel: el.getAttribute('rel') || 'icon',
    type: el.getAttribute('type'),
    sizes: el.getAttribute('sizes'),
    href: el.getAttribute('href') || DEFAULT_FAVICON_URL,
  }));

  // Remove existing icon links to ensure browsers (especially Chrome) immediately switch tabs
  existingIcons.forEach((el) => el.remove());

  const dynamicLink = document.createElement('link');
  dynamicLink.rel = 'icon';
  dynamicLink.dataset.dynamicFavicon = 'true';
  if (faviconUrl.endsWith('.ico') || faviconUrl.includes('.ico?')) {
    dynamicLink.type = 'image/x-icon';
  } else if (faviconUrl.includes('f_png') || faviconUrl.toLowerCase().includes('.png')) {
    dynamicLink.type = 'image/png';
  }
  dynamicLink.href = faviconUrl;
  head.appendChild(dynamicLink);

  return () => {
    dynamicLink.remove();
    snapshot.forEach((item) => {
      const restored = document.createElement('link');
      restored.rel = item.rel;
      if (item.type) restored.type = item.type;
      if (item.sizes) restored.sizes = item.sizes;
      restored.href = item.href;
      head.appendChild(restored);
    });
  };
}
