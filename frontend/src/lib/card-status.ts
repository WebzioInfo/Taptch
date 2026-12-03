export const CARD_STATUSES = [
  'UNASSIGNED',
  'NO_ACTIVE_PROFILE',
  'ASSIGNED',
  'ACTIVE',
  'SUSPENDED',
  'LOST',
] as const;

export type CardStatus = (typeof CARD_STATUSES)[number];

export const CARD_STATUS_LABELS: Record<CardStatus, string> = {
  UNASSIGNED: 'Unassigned',
  NO_ACTIVE_PROFILE: 'No active profile',
  ASSIGNED: 'Assigned',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  LOST: 'Lost',
};

export function normalizeCardStatus(raw?: string | null): CardStatus {
  const upper = (raw || '').toUpperCase();
  if (upper === 'ACTIVE') return 'ACTIVE';
  if (upper === 'NO_ACTIVE_PROFILE') return 'NO_ACTIVE_PROFILE';
  if (upper === 'ASSIGNED' || upper === 'PROFILE_ATTACHED' || upper === 'ACTIVATION_PENDING') {
    return 'ASSIGNED';
  }
  if (upper === 'SUSPENDED' || upper === 'REVOKED' || upper === 'DEACTIVATED') return 'SUSPENDED';
  if (upper === 'LOST') return 'LOST';
  return 'UNASSIGNED';
}
