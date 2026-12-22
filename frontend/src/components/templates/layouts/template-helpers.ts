import * as React from 'react';
import QRCode from 'qrcode';
import type { ProfileRenderData } from '../ProfileRenderer';

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function normalizeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function resolveProfileUpi(profile: ProfileRenderData) {
  const read = (value: unknown) => typeof value === 'string' ? value.trim() : '';
  const { customFields } = profile;
  return {
    upiId: read(profile.upiId) || read(customFields?.upiId),
    upiPayeeName: read(profile.upiPayeeName) || read(customFields?.upiPayeeName)
      || (profile.businessProfileType === 'company' ? read(profile.company?.name) : '')
      || read(profile.displayName) || 'Payee',
    upiQrDataUrl: read(profile.upiQrDataUrl) || read(customFields?.upiQrDataUrl),
  };
}

export function isValidUpiId(raw?: string | null): boolean {
  if (!raw) return false;
  return /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(raw.trim());
}

/**
 * Lazily injects a template's Google Font stylesheet only when that template renders.
 */
export function useTemplateFont(fontId: string, href: string) {
  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const linkId = `taptch-tpl-font-${fontId}`;
    if (document.getElementById(linkId)) return;
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }, [fontId, href]);
}

/**
 * Generates an inline UPI QR data URL whenever a valid UPI ID is present.
 */
export function useUpiQrDataUrl(upiId: string, payeeName: string): string | null {
  const [qr, setQr] = React.useState<{ uri: string; url: string } | null>(null);
  const uri = isValidUpiId(upiId)
    ? 'upi://pay?pa=' + encodeURIComponent(upiId.trim()) + '&pn=' + encodeURIComponent(payeeName.trim() || 'Payee') + '&cu=INR'
    : '';

  React.useEffect(() => {
    if (!uri) return;
    let active = true;
    QRCode.toDataURL(uri, {
      width: 240,
      margin: 1,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQr({ uri, url });
      })
      .catch(() => {
        if (active) setQr(null);
      });
    return () => {
      active = false;
    };
  }, [uri]);

  return qr?.uri === uri ? qr.url : null;
}
