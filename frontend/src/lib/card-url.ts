import { env } from '../config/env';

/**
 * Single shared helper for building the public NFC card URL: https://{base}/{id}
 */
export function buildCardUrl(id: string): string {
  const base = (env.nfcPublicBaseUrl || env.appUrl || '').trim().replace(/\/+$/, '');
  const cleanId = (id || '').trim();
  if (!cleanId) return base;
  return `${base}/${encodeURIComponent(cleanId)}`;
}

/**
 * Single shared helper for building the public profile URL:
 * https://{base}/p/{slug} (personal) or https://{base}/b/{slug} (business)
 */
export function buildProfileUrl(profile: {
  slug?: string | null;
  profileType?: string | null;
}): string {
  const base = (env.nfcPublicBaseUrl || env.appUrl || '').trim().replace(/\/+$/, '');
  const slug = (profile?.slug || '').trim();
  const prefix = profile?.profileType === 'business' ? 'b' : 'p';
  if (!slug) return base;
  return `${base}/${prefix}/${encodeURIComponent(slug)}`;
}

export function formatCardUrlDisplay(id: string): string {
  const full = buildCardUrl(id);
  return full.replace(/^https?:\/\//i, '');
}

/**
 * Canonical URL resolver for any card object (purchased_cards or cards)
 * across Admin, Customer Dashboard, QR, Copy, and Write-to-Tag flows.
 */
export function resolveCardPublicUrl(card?: {
  cardCode?: string | null;
  urlId?: string | null;
  redirectToken?: string | null;
  id?: string | null;
} | null): string {
  if (!card) return '';
  const identifier = (card.cardCode || card.urlId || card.redirectToken || card.id || '').trim();
  if (!identifier) return '';
  return buildCardUrl(identifier);
}

/**
 * Single source of truth for a personal account owner's permanent NFC URL:
 * {base}/{owner.nfc_url_code}
 */
export function getOwnerNfcUrl(owner?: {
  nfcUrlCode?: string | null;
  personalNfcToken?: string | null;
} | null): string {
  const code = (owner?.nfcUrlCode || owner?.personalNfcToken || '').trim();
  if (!code) return '';
  return buildCardUrl(code);
}

/**
 * Resolves the public NFC URL for an admin card row/detail:
 * - Personal accounts always use the owner's permanent Taptch URL ({base}/{owner.nfcUrlCode}).
 * - Business accounts keep their per-card URL.
 */
export function resolveAdminCardUrl(card?: {
  id?: string | null;
  cardCode?: string | null;
  urlId?: string | null;
  redirectToken?: string | null;
  nfcUrl?: string | null;
  organizationId?: string | null;
  ownerAccountType?: string | null;
  ownerNfcUrlCode?: string | null;
  ownerPersonalNfcToken?: string | null;
} | null): string {
  if (!card) return '';
  const isPersonal =
    !card.organizationId &&
    (card.ownerAccountType || 'personal').toLowerCase() !== 'business';
  if (isPersonal) {
    const ownerUrl = getOwnerNfcUrl({
      nfcUrlCode: card.ownerNfcUrlCode,
      personalNfcToken: card.ownerPersonalNfcToken,
    });
    if (ownerUrl) return ownerUrl;
    if (card.nfcUrl) return card.nfcUrl;
  }
  return card.nfcUrl || resolveCardPublicUrl(card);
}

