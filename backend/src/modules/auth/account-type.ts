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
): Promise < CanonicalAccountType | null > {
    const explicit = normalizeAccountType(user.accountType);
    if(explicit) return explicit;

    if(user.business && user.business.trim() !== '') {
    return 'business';
  }

  const [memberRows, profileRows] = await Promise.all([
    db
      .select({ id: schema.members.id })
      .from(schema.members)
      .where(eq(schema.members.userId, user.id))
      .limit(1),
    db
      .select({ id: schema.profiles.id, profileType: schema.profiles.profileType })
      .from(schema.profiles)
      .where(
        and(
          eq(schema.profiles.ownerId, user.id),
          ne(schema.profiles.status, 'DELETED'),
          isNull(schema.profiles.deletedAt),
        ),
      )
      .limit(5),
  ]);

    if (memberRows && memberRows.length > 0) {
      return 'business';
    }
    if (profileRows && profileRows.some((p: any) => p.profileType === 'business')) {
      return 'business';
    }
    if (profileRows && profileRows.length > 0) {
      return 'personal';
    }

    return null;
  }
