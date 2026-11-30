import { and, eq, ne, isNull } from 'drizzle-orm';
import * as schema from '../../database/schema';

export type CanonicalAccountType = 'personal' | 'business';

export function normalizeAccountType(raw?: string | null): CanonicalAccountType | null {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'business') return 'business';
  if (clean === 'personal') return 'personal';
  return null;
}

/**
 * Authoritatively resolves a user's account type from the database.
 * Respects explicit `users.account_type`; for legacy NULL rows, checks
 * organization memberships (`members`), `users.business`, and active business profiles.
 */
export async function resolveUserAccountType(
  db: any,
  user: { id: string; accountType?: string | null; business?: string | null },
): Promise<CanonicalAccountType> {
  const explicit = normalizeAccountType(user.accountType);
  if (explicit) return explicit;

  if (user.business && user.business.trim() !== '') {
    return 'business';
  }

  const [memberRows, businessProfileRows] = await Promise.all([
    db
      .select({ id: schema.members.id })
      .from(schema.members)
      .where(eq(schema.members.userId, user.id))
      .limit(1),
    db
      .select({ id: schema.profiles.id })
      .from(schema.profiles)
      .where(
        and(
          eq(schema.profiles.ownerId, user.id),
          eq(schema.profiles.profileType, 'business'),
          ne(schema.profiles.status, 'DELETED'),
          isNull(schema.profiles.deletedAt),
        ),
      )
      .limit(1),
  ]);

  if ((memberRows && memberRows.length > 0) || (businessProfileRows && businessProfileRows.length > 0)) {
    return 'business';
  }

  return 'personal';
}
