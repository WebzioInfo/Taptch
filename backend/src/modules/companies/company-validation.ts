import { BadRequestException } from '@nestjs/common';
import { isReservedUsername } from '../../common/constants/reserved-usernames';

export type ValidationResult<T> =
  | { ok: true; value: T; message?: never }
  | { ok: false; message: string; value?: never };

export interface FieldValidationErrorItem {
  field: string;
  message: string;
}

export function throwFieldValidationErrors(errors: FieldValidationErrorItem[]): never {
  throw new BadRequestException({
    message: errors[0]?.message || 'Validation failed',
    errors,
  });
}

/**
 * Strip HTML tags and ASCII control characters from user text inputs.
 */
export function stripHtmlAndControl(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function sanitizeOptionalText(
  raw: unknown,
  field: string,
  maxLen: number,
  errors: FieldValidationErrorItem[],
  minLen = 0,
): string | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = stripHtmlAndControl(String(raw));
  if (!cleaned) return null;
  if (minLen > 0 && cleaned.length < minLen) {
    errors.push({ field, message: `Must be at least ${minLen} characters.` });
    return cleaned;
  }
  if (cleaned.length > maxLen) {
    errors.push({ field, message: `Must be at most ${maxLen} characters.` });
    return cleaned;
  }
  return cleaned;
}

/**
 * Normalize Indian (+91, 0 prefix, 10 digits starting 6-9) and international E.164 phones (8-15 digits).
 */
export function normalizePhoneToE164(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw));
  if (!cleaned) return { ok: true, value: null };

  const compact = cleaned.replace(/[\s\-().]/g, '');
  // Indian 10-digit mobile starting 6-9
  if (/^[6-9][0-9]{9}$/.test(compact)) {
    return { ok: true, value: `+91${compact}` };
  }
  // Indian 0-prefixed 11-digit starting 0 + [6-9]
  if (/^0[6-9][0-9]{9}$/.test(compact)) {
    return { ok: true, value: `+91${compact.slice(1)}` };
  }
  // Indian 91-prefixed 12-digit without +
  if (/^91[6-9][0-9]{9}$/.test(compact)) {
    return { ok: true, value: `+${compact}` };
  }
  // +91 followed by 10 digits starting 6-9
  if (/^\+91[6-9][0-9]{9}$/.test(compact)) {
    return { ok: true, value: compact };
  }
  // General international E.164: + followed by 8-15 digits (first digit 1-9)
  if (/^\+[1-9][0-9]{7,14}$/.test(compact)) {
    return { ok: true, value: compact };
  }
  return {
    ok: false,
    message: 'Enter a valid Indian or international E.164 phone number (e.g. +919876543210).',
  };
}

export function validatePhoneExtension(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw));
  if (!cleaned) return { ok: true, value: null };
  if (!/^[0-9]{1,6}$/.test(cleaned)) {
    return { ok: false, message: 'Extension must be digits only (max 6).' };
  }
  return { ok: true, value: cleaned };
}

export function validateEmailAddress(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw)).toLowerCase();
  if (!cleaned) return { ok: true, value: null };
  if (cleaned.length > 254) {
    return { ok: false, message: 'Email must be at most 254 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  return { ok: true, value: cleaned };
}

export function normalizeHttpUrl(
  raw: unknown,
  options?: { requireCloudinary?: boolean },
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw));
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
    const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim().toLowerCase();
    const hostOk = parsed.hostname.toLowerCase() === 'res.cloudinary.com';
    const pathOk = cloudName
      ? parsed.pathname.toLowerCase().startsWith(`/${cloudName}/`)
      : parsed.pathname.length > 1;
    if (!hostOk || !pathOk) {
      return {
        ok: false,
        message: 'Image URL must be hosted on the project Cloudinary domain.',
      };
    }
  }

  return { ok: true, value: parsed.toString() };
}

const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function validateGstNumber(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw)).toUpperCase();
  if (!cleaned) return { ok: true, value: null };
  if (!GST_REGEX.test(cleaned)) {
    return { ok: false, message: 'Enter a valid 15-character Indian GST number.' };
  }
  return { ok: true, value: cleaned };
}

export function validatePincode(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw));
  if (!cleaned) return { ok: true, value: null };
  if (!/^[0-9]{6}$/.test(cleaned)) {
    return { ok: false, message: 'Pincode must be 6 digits.' };
  }
  return { ok: true, value: cleaned };
}

export function validateFoundedYear(
  raw: unknown,
): { ok: boolean; value?: number | null; message?: string } {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
  const num = Number(raw);
  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(num) || num < 1800 || num > currentYear) {
    return { ok: false, message: `Founded year must be between 1800 and ${currentYear}.` };
  }
  return { ok: true, value: num };
}

export function validateHexColor(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const cleaned = stripHtmlAndControl(String(raw));
  if (!cleaned) return { ok: true, value: null };
  if (!/^#[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return { ok: false, message: 'Brand colour must be a valid #RRGGBB hex code.' };
  }
  return { ok: true, value: cleaned.toUpperCase() };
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

export function validateEmployeeSlug(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  const cleaned = stripHtmlAndControl(String(raw || '')).toLowerCase();
  if (cleaned.length < 3 || cleaned.length > 30) {
    return { ok: false, message: 'Slug must be between 3 and 30 characters.' };
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleaned)) {
    return {
      ok: false,
      message:
        'Slug may only contain lowercase letters, numbers, and single hyphens (no leading, trailing, or double hyphens).',
    };
  }
  if (SLUG_BLOCKLIST.has(cleaned) || isReservedUsername(cleaned)) {
    return { ok: false, message: 'This URL slug is reserved and cannot be used.' };
  }
  return { ok: true, value: cleaned };
}

export function validateCataloguePrice(
  raw: unknown,
): { ok: boolean; value?: string | null; message?: string } {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
  const str = String(raw).trim();
  const num = Number(str);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, message: 'Price must be a number >= 0.' };
  }
  if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(str) && Number(num.toFixed(2)) !== num) {
    return { ok: false, message: 'Price can have at most 2 decimal places.' };
  }
  return { ok: true, value: num.toFixed(2) };
}
