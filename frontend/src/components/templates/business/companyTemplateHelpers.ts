import type { NormalizedBusinessProfile } from './businessProfileUtils';

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DAY_LABELS: Record<string, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

export function getDayDisplayName(day: string): string {
  return DAY_LABELS[day.toLowerCase()] || day;
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export interface KolkataHoursStatus {
  todayKey: string;
  isOpenNow: boolean | null;
}

/**
 * Computes today's weekday key and live Open/Closed status in Asia/Kolkata timezone.
 */
export function computeKolkataBusinessStatus(
  businessHours: NormalizedBusinessProfile['businessHours'],
  now: Date = new Date(),
): KolkataHoursStatus {
  if (!Array.isArray(businessHours) || businessHours.length === 0) {
    return { todayKey: '', isOpenNow: null };
  }

  let weekdayShort = '';
  let hour = 0;
  let minute = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    weekdayShort = (parts.find((p) => p.type === 'weekday')?.value || '').toLowerCase().slice(0, 3);
    hour = Number(parts.find((p) => p.type === 'hour')?.value || '0');
    minute = Number(parts.find((p) => p.type === 'minute')?.value || '0');
  } catch {
    weekdayShort = DAY_KEYS[now.getDay()];
    hour = now.getHours();
    minute = now.getMinutes();
  }

  const todayEntry = businessHours.find((h) => h.day.toLowerCase() === weekdayShort);
  if (!todayEntry) {
    return { todayKey: weekdayShort, isOpenNow: null };
  }
  if (todayEntry.closed) {
    return { todayKey: weekdayShort, isOpenNow: false };
  }

  const openMins = parseMinutes(todayEntry.open);
  const closeMins = parseMinutes(todayEntry.close);
  if (openMins === null || closeMins === null) {
    return { todayKey: weekdayShort, isOpenNow: true };
  }

  const nowMins = hour * 60 + minute;
  return {
    todayKey: weekdayShort,
    isOpenNow: nowMins >= openMins && nowMins < closeMins,
  };
}

export function buildGoogleMapsHref(address?: string | null): string {
  if (!address || !address.trim()) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

export function buildUpiDeepLink(upiId: string, payeeName: string): string {
  if (!upiId.trim()) return '';
  return `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(payeeName.trim() || 'Company')}&cu=INR`;
}
