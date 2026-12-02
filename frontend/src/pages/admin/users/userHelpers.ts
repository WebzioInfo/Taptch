export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  systemRole: string;
  accountType?: 'personal' | 'business' | null;
  business?: string | null;
  status: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface UsersResponse {
  items: AdminUserRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UserProfileSummary {
  id: string;
  slug: string;
  displayName: string;
  profileType: string;
  status: string;
  createdAt: string;
}

export interface UserDetailsResponse {
  user: AdminUserRow & { updatedAt: string };
  profiles: UserProfileSummary[];
}

export const PROTECTED_ADMIN_ROLES = new Set(['super_admin', 'admin', 'support_admin']);

export const USER_ROLE_OPTIONS = [
  { value: 'ALL', label: 'All Roles' },
  { value: 'user', label: 'User' },
  { value: 'staff', label: 'Staff' },
  { value: 'support_admin', label: 'Support Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'super_admin', label: 'Super Admin' },
] as const;

export const USER_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Blocked' },
] as const;

export const ACCOUNT_TYPE_OPTIONS = [
  { value: 'ALL', label: 'All Accounts' },
  { value: 'personal', label: 'Personal Accounts' },
  { value: 'business', label: 'Business Accounts' },
] as const;

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export function isProtectedAdminRole(role?: string | null): boolean {
  return PROTECTED_ADMIN_ROLES.has((role || '').trim().toLowerCase());
}

export function isUserBlocked(status?: string | null): boolean {
  const s = (status || '').trim().toLowerCase();
  return s === 'suspended' || s === 'deactivated';
}

export function formatRoleLabel(role?: string | null): string {
  const clean = (role || 'user').trim().toLowerCase();
  switch (clean) {
    case 'super_admin':
      return 'Super Admin';
    case 'support_admin':
      return 'Support Admin';
    case 'admin':
      return 'Admin';
    case 'staff':
      return 'Staff';
    default:
      return 'User';
  }
}

export function formatProfileStatus(status?: string | null): {
  label: string;
  className: string;
} {
  const upper = (status || '').trim().toUpperCase();
  if (upper === 'PUBLISHED') {
    return { label: 'Published', className: 'bg-[#dcfce7] text-[#166534]' };
  }
  if (upper === 'SUSPENDED') {
    return { label: 'Suspended', className: 'bg-[#fee2e2] text-[#991b1b]' };
  }
  return { label: 'Draft', className: 'bg-[#f3f4f6] text-[#374151]' };
}

const istJoinedFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export function formatJoinedIst(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return istJoinedFormatter.format(date);
}
