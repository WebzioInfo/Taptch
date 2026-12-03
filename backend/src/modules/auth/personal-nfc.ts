import * as crypto from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../../database/schema';
import { buildCardUrl } from '../cards/card-serializer';

/**
 * Generates a compact, URL-safe, permanent identifier for a Personal Account.
 * Example: 8 lowercase alphanumeric characters (e.g. "k8m2p9x4").
 */
export function generatePersonalNfcToken(): string {
  return crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'a').slice(0, 8).toLowerCase();
}

/**
 * Ensures the given user has a permanent `personalNfcToken` stored on `users`.
 * Never overwrites an existing token.
 */
export async function ensurePersonalNfcToken(
  db: any,
  userId: string,
): Promise<{ token: string; url: string }> {
  const [existing] = await db
    .select({ personalNfcToken: schema.users.personalNfcToken })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  if (existing?.personalNfcToken) {
    return {
      token: existing.personalNfcToken,
      url: buildCardUrl(existing.personalNfcToken),
    };
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generatePersonalNfcToken();
    try {
      const [updated] = await db
        .update(schema.users)
        .set({ personalNfcToken: candidate, updatedAt: new Date() })
        .where(eq(schema.users.id, userId))
        .returning({ personalNfcToken: schema.users.personalNfcToken });

      if (updated?.personalNfcToken) {
        return {
          token: updated.personalNfcToken,
          url: buildCardUrl(updated.personalNfcToken),
        };
      }
    } catch {
      // Retry on unique collision
    }
  }

  const fallback = crypto.randomBytes(6).toString('hex');
  await db
    .update(schema.users)
    .set({ personalNfcToken: fallback, updatedAt: new Date() })
    .where(eq(schema.users.id, userId));

  return { token: fallback, url: buildCardUrl(fallback) };
}

/**
 * Single source of truth for resolving the canonical NFC URL of a purchased card.
 * - Business Account cards (organizationId set or business account) retain their per-card URL.
 * - Personal Account cards ALWAYS resolve to the account's permanent `users.personal_nfc_token` URL.
 */
export async function resolveCanonicalCardNfcUrl(
  db: any,
  opts: {
    userId?: string | null;
    organizationId?: string | null;
    fallbackNfcUrl?: string | null;
    fallbackCardCode?: string | null;
    fallbackRedirectToken?: string | null;
  },
): Promise<{ isPersonal: boolean; token: string | null; url: string | null }> {
  const fallbackToken = opts.fallbackCardCode || opts.fallbackRedirectToken || null;
  const fallbackUrl =
    opts.fallbackNfcUrl || (fallbackToken ? buildCardUrl(fallbackToken) : null);

  if (opts.organizationId || !opts.userId) {
    return { isPersonal: false, token: fallbackToken, url: fallbackUrl };
  }

  const { resolveUserAccountType } = await import('./account-type');
  const [user] = await db
    .select({
      id: schema.users.id,
      accountType: schema.users.accountType,
      business: schema.users.business,
      personalNfcToken: schema.users.personalNfcToken,
    })
    .from(schema.users)
    .where(eq(schema.users.id, opts.userId))
    .limit(1);

  if (!user) {
    return { isPersonal: false, token: fallbackToken, url: fallbackUrl };
  }

  const resolvedType = await resolveUserAccountType(db, user);
  if (resolvedType === 'business') {
    return { isPersonal: false, token: fallbackToken, url: fallbackUrl };
  }

  if (user.personalNfcToken) {
    return {
      isPersonal: true,
      token: user.personalNfcToken,
      url: buildCardUrl(user.personalNfcToken),
    };
  }

  const provisioned = await ensurePersonalNfcToken(db, opts.userId);
  return { isPersonal: true, token: provisioned.token, url: provisioned.url };
}
