export interface FieldErrorMap {
  [field: string]: string;
}

export function stripHtmlAndControl(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function normalizePhoneToE164(
  raw?: string | null,
): { ok: true; value: string | null } | { ok: false; message: string } {
  const cleaned = stripHtmlAndControl(raw || '');
  if (!cleaned) return { ok: true, value: null };
  const compact = cleaned.replace(/[\s\-().]/g, '');
  if (/^[0-9]{10}$/.test(compact)) return { ok: true, value: `+91${compact}` };
  if (/^0[0-9]{10}$/.test(compact)) return { ok: true, value: `+91${compact.slice(1)}` };
  if (/^91[0-9]{10}$/.test(compact)) return { ok: true, value: `+${compact}` };
  if (/^\+91[0-9]{10}$/.test(compact)) return { ok: true, value: compact };
  if (/^\+[1-9][0-9]{7,14}$/.test(compact)) return { ok: true, value: compact };
  return {
    ok: false,
    message: 'Enter a valid Indian or international E.164 phone number (e.g. +919876543210).',
  };
}

export function validatePhoneExtension(
  raw?: string | null,
): { ok: true; value: string | null } | { ok: false; message: string } {
  const cleaned = stripHtmlAndControl(raw || '');
  if (!cleaned) return { ok: true, value: null };
  if (!/^[0-9]{1,6}$/.test(cleaned)) {
    return { ok: false, message: 'Extension must be digits only (max 6).' };
  }
  return { ok: true, value: cleaned };
}

export function validateEmailAddress(
  raw?: string | null,
): { ok: true; value: string | null } | { ok: false; message: string } {
  const cleaned = stripHtmlAndControl(raw || '').toLowerCase();
  if (!cleaned) return { ok: true, value: null };
  if (cleaned.length > 254) return { ok: false, message: 'Email must be at most 254 characters.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  return { ok: true, value: cleaned };
}

export function normalizeHttpUrl(
  raw?: string | null,
  options?: { requireCloudinary?: boolean },
): { ok: true; value: string | null } | { ok: false; message: string } {
  const cleaned = stripHtmlAndControl(raw || '');
  if (!cleaned) return { ok: true, value: null };
  if (/^(javascript|data|vbscript):/i.test(cleaned)) {
    return { ok: false, message: 'Unsafe URL protocol is not allowed.' };
  }
  const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  if (candidate.length > 2048) {
    return { ok: false, message: 'URL must be at most 2048 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, message: 'Enter a valid http/https URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, message: 'Only http and https URLs are allowed.' };
  }
  if (!parsed.hostname.includes('.')) {
    return { ok: false, message: 'Enter a valid URL with a domain.' };
  }
  if (options?.requireCloudinary) {
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com' || parsed.pathname.length <= 1) {
      return { ok: false, message: 'Image URL must be hosted on the project Cloudinary domain.' };
    }
  }
  return { ok: true, value: parsed.toString() };
}

export const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function validateGstNumber(raw?: string | null): string | null {
  const cleaned = stripHtmlAndControl(raw || '').toUpperCase();
  if (!cleaned) return null;
  if (!GST_REGEX.test(cleaned)) return 'Enter a valid 15-character Indian GST number.';
  return null;
}

export function validatePincode(raw?: string | null): string | null {
  const cleaned = stripHtmlAndControl(raw || '');
  if (!cleaned) return null;
  if (!/^[0-9]{6}$/.test(cleaned)) return 'Pincode must be 6 digits.';
  return null;
}

export function validateFoundedYear(raw?: string | number | null): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(num) || num < 1800 || num > currentYear) {
    return `Founded year must be between 1800 and ${currentYear}.`;
  }
  return null;
}

export function validateHexColor(raw?: string | null): string | null {
  const cleaned = stripHtmlAndControl(raw || '');
  if (!cleaned) return null;
  if (!/^#[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return 'Brand colour must be a valid #RRGGBB hex code.';
  }
  return null;
}

const SLUG_BLOCKLIST = new Set([
  'admin',
  'api',
  'p',
  'b',
  'dashboard',
  'builder',
  'login',
  'register',
  'pricing',
  'support',
]);

export function validateEmployeeSlug(raw?: string | null): string | null {
  const cleaned = stripHtmlAndControl(raw || '').toLowerCase();
  if (cleaned.length < 3 || cleaned.length > 30) {
    return 'Slug must be between 3 and 30 characters.';
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleaned)) {
    return 'Slug may only contain lowercase letters, digits, and single hyphens.';
  }
  if (SLUG_BLOCKLIST.has(cleaned)) {
    return 'This URL slug is reserved and cannot be used.';
  }
  return null;
}

export function extractApiFieldErrors(err: unknown): FieldErrorMap {
  const out: FieldErrorMap = {};
  if (!err || typeof err !== 'object') return out;
  const anyErr = err as { errors?: Array<{ field?: string; message?: string }>; details?: any };
  if (anyErr.details && typeof anyErr.details === 'object') {
    for (const [key, messages] of Object.entries(anyErr.details)) {
      if (Array.isArray(messages) && typeof messages[0] === 'string') out[key] = messages[0];
    }
  }
  const list = Array.isArray(anyErr.errors)
    ? anyErr.errors
    : Array.isArray(anyErr.details?.errors)
      ? anyErr.details.errors
      : [];
  for (const item of list) {
    if (item?.field && item?.message && !out[item.field]) {
      out[item.field] = item.message;
    }
  }
  return out;
}
