import { Injectable, UnauthorizedException, BadRequestException, ForbiddenException, HttpException, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { EmailService } from './email.service';
import { RedisService } from '../../database/redis.service';
import * as schema from '../../database/schema';
import { eq, and, gt, sql } from 'drizzle-orm';
import { resolveUserAccountType } from './account-type';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private dbService: DatabaseService,
    private redisService: RedisService,
    private readonly emailService: EmailService,
  ) { }

  /**
   * Generates a secure, 60-second single-use exchange ticket.
   * Persisted in Redis/memory AND PostgreSQL verifications table so multi-worker deployments
   * and cross-instance callbacks always resolve reliably.
   */
  async createExchangeCode(token: string, userId: string, correlationId?: string): Promise<string> {
    const exchangeCode = crypto.randomBytes(24).toString('base64url');
    const codeHashPrefix = crypto.createHash('sha256').update(exchangeCode).digest('hex').slice(0, 8);
    const txTag = correlationId ? ` tx=${correlationId}` : '';
    const key = `auth:code:${exchangeCode}`;
    const payload = JSON.stringify({ token, userId });
    const cacheMode =
      typeof this.redisService.getCacheStatus === 'function'
        ? this.redisService.getCacheStatus().mode
        : 'cache';

    await this.redisService.set(key, payload, 60);

    try {
      const inserted = await this.dbService.db
        .insert(schema.verifications)
        .values({
          id: crypto.randomUUID(),
          identifier: `oauth_exchange:${exchangeCode}`,
          value: payload,
          expiresAt: sql`NOW() + interval '60 seconds'` as unknown as Date,
        })
        .returning({ expiresAt: schema.verifications.expiresAt });

      const expiresIso = inserted?.[0]?.expiresAt
        ? new Date(inserted[0].expiresAt).toISOString()
        : new Date(Date.now() + 60 * 1000).toISOString();

      this.logger.log(
        `[OAuth]${txTag} Created single-use exchange ticket [${codeHashPrefix}] for user=${userId} storage=${cacheMode}+postgres expiresAt=${expiresIso}`,
      );
    } catch (e: any) {
      this.logger.warn(
        `[OAuth]${txTag} Could not persist exchange ticket [${codeHashPrefix}] to verifications table (storage=${cacheMode}-only): ${e?.message}`,
      );
    }

    return exchangeCode;
  }

  /**
   * Consumes a single-use exchange ticket, immediately destroying it from storage.
   */
  async consumeExchangeCode(code: string, correlationId?: string): Promise<{ token: string; userId: string } | null> {
    const txTag = correlationId ? ` tx=${correlationId}` : '';
    if (!code || typeof code !== 'string' || !code.trim()) {
      this.logger.warn(`[OAuth]${txTag} Exchange rejected: missing_code`);
      return null;
    }
    const cleanCode = code.trim();
    const codeHashPrefix = crypto.createHash('sha256').update(cleanCode).digest('hex').slice(0, 8);
    const key = `auth:code:${cleanCode}`;
    const cacheMode =
      typeof this.redisService.getCacheStatus === 'function'
        ? this.redisService.getCacheStatus().mode
        : 'cache';

    // 1. Check Redis/cache first
    const redisData = await this.redisService.get(key);
    if (redisData) {
      await this.redisService.del(key);
      try {
        await this.dbService.db
          .delete(schema.verifications)
          .where(eq(schema.verifications.identifier, `oauth_exchange:${cleanCode}`));
      } catch {
        // ignore
      }
      try {
        this.logger.log(`[OAuth]${txTag} Exchange ticket [${codeHashPrefix}] consumed from storage=${cacheMode}`);
        return JSON.parse(redisData);
      } catch {
        this.logger.warn(`[OAuth]${txTag} Exchange rejected [${codeHashPrefix}]: malformed_cache_payload`);
        return null;
      }
    }

    // 2. Fallback to PostgreSQL verifications table (atomic single-use delete)
    try {
      const deleted = await this.dbService.db
        .delete(schema.verifications)
        .where(
          and(
            eq(schema.verifications.identifier, `oauth_exchange:${cleanCode}`),
            gt(schema.verifications.expiresAt, sql`NOW()`),
          ),
        )
        .returning();

      if (deleted.length > 0 && deleted[0].value) {
        this.logger.log(
          `[OAuth]${txTag} Exchange ticket [${codeHashPrefix}] consumed from storage=postgres (cache=${cacheMode} miss)`,
        );
        return JSON.parse(deleted[0].value);
      }

      // Diagnose whether it was missing or expired for safe observability
      const existing = await this.dbService.db
        .select({ expiresAt: schema.verifications.expiresAt })
        .from(schema.verifications)
        .where(eq(schema.verifications.identifier, `oauth_exchange:${cleanCode}`))
        .limit(1);

      if (existing.length > 0) {
        this.logger.warn(
          `[OAuth]${txTag} Exchange rejected [${codeHashPrefix}]: expired_in_postgres expiresAt=${new Date(existing[0].expiresAt).toISOString()}`,
        );
      } else {
        this.logger.warn(
          `[OAuth]${txTag} Exchange rejected [${codeHashPrefix}]: not_found_or_already_consumed (checked=${cacheMode}+postgres)`,
        );
      }
    } catch (e: any) {
      this.logger.warn(`[OAuth]${txTag} Exchange error [${codeHashPrefix}]: ${e?.message}`);
    }

    return null;
  }

  async signIn(email: string, pass: string) {
    if (!email || !email.trim()) {
      throw new BadRequestException('Enter your email address.');
    }
    if (!pass) {
      throw new BadRequestException('Enter your password.');
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Fetch user by email
    const users = await this.dbService.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (users.length === 0) {
      throw new UnauthorizedException('Email or password is incorrect. Check your details and try again.');
    }

    const user = users[0];

    // Check account status
    if (user.status === 'suspended' || user.status === 'deactivated') {
      throw new UnauthorizedException('Sign-in is temporarily restricted. Please contact support.');
    }

    // 2. Fetch password hash from accounts table
    const accounts = await this.dbService.db
      .select()
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.userId, user.id),
          eq(schema.accounts.providerId, 'credential'),
        ),
      )
      .limit(1);

    if (accounts.length === 0 || !accounts[0].password) {
      throw new UnauthorizedException('Email or password is incorrect. Check your details and try again.');
    }

    // 3. Verify password hash (supports bcrypt and better-auth scrypt)
    let isValid = false;
    const storedHash = accounts[0].password;
    if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
      isValid = await bcrypt.compare(pass, storedHash);
    } else {
      try {
        const { verifyPassword } = require('@better-auth/utils/password');
        isValid = await verifyPassword(storedHash, pass);
        if (isValid) {
          // Seamlessly migrate legacy scrypt hash to modern bcrypt
          const upgradedBcryptHash = await bcrypt.hash(pass, 10);
          await this.dbService.db
            .update(schema.accounts)
            .set({ password: upgradedBcryptHash })
            .where(eq(schema.accounts.id, accounts[0].id));
        }
      } catch {
        isValid = false;
      }
    }

    if (!isValid) {
      throw new UnauthorizedException('Email or password is incorrect. Check your details and try again.');
    }

    if (!user.emailVerified) {
      throw new ForbiddenException({
        message: "Your email isn't verified yet.",
        code: 'EMAIL_UNVERIFIED',
      });
    }

    // 4. Create new session token (30 days validity)
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const session = await this.dbService.db
      .insert(schema.sessions)
      .values({
        id: crypto.randomUUID(),
        userId: user.id,
        token,
        expiresAt,
        ipAddress: null,
        userAgent: null,
      })
      .returning();

    const resolvedAccountType = await resolveUserAccountType(this.dbService.db, user);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image || null,
        systemRole: user.systemRole,
        accountType: resolvedAccountType,
        business: user.business || null,
      },
      session: {
        token,
        expiresAt,
      },
    };
  }

  private async createOtpRecord(prefix: 'email_otp' | 'reset_otp', email: string, ttlMinutes = 10): Promise<string> {
    const normalizedEmail = email.trim().toLowerCase();
    const identifier = `${prefix}:${normalizedEmail}`;
    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    await this.dbService.db
      .delete(schema.verifications)
      .where(eq(schema.verifications.identifier, identifier));

    await this.dbService.db.insert(schema.verifications).values({
      id: crypto.randomUUID(),
      identifier,
      value: JSON.stringify({ code, attempts: 0 }),
      expiresAt,
    });

    await this.emailService.sendOtpEmail(normalizedEmail, code, prefix, ttlMinutes);

    return code;
  }

  private async verifyOtpRecord(
    prefix: 'email_otp' | 'reset_otp',
    email: string,
    code: string,
    consumeOnSuccess: boolean,
  ): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    const identifier = `${prefix}:${normalizedEmail}`;
    const cleanCode = (code || '').replace(/\D/g, '');

    if (cleanCode.length !== 6) {
      throw new BadRequestException({ message: 'Enter the 6-digit code.', code: 'WRONG_CODE' });
    }

    const [record] = await this.dbService.db
      .select()
      .from(schema.verifications)
      .where(eq(schema.verifications.identifier, identifier))
      .limit(1);

    if (!record) {
      throw new BadRequestException({ message: 'This code has expired. Request a new one.', code: 'EXPIRED' });
    }

    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      await this.dbService.db
        .delete(schema.verifications)
        .where(eq(schema.verifications.id, record.id));
      throw new BadRequestException({ message: 'This code has expired. Request a new one.', code: 'EXPIRED' });
    }

    let parsed: { code: string; attempts: number } = { code: '', attempts: 0 };
    try {
      parsed = JSON.parse(record.value);
    } catch {
      throw new BadRequestException({ message: 'This code has expired. Request a new one.', code: 'EXPIRED' });
    }

    if (parsed.attempts >= 5) {
      throw new HttpException(
        { message: 'Too many incorrect attempts. Request a new code.', code: 'LOCKED' },
        429,
      );
    }

    if (parsed.code !== cleanCode) {
      await this.dbService.db
        .update(schema.verifications)
        .set({
          value: JSON.stringify({ code: parsed.code, attempts: parsed.attempts + 1 }),
          updatedAt: new Date(),
        })
        .where(eq(schema.verifications.id, record.id));

      if (parsed.attempts + 1 >= 5) {
        throw new HttpException(
          { message: 'Too many incorrect attempts. Request a new code.', code: 'LOCKED' },
          429,
        );
      }

      throw new BadRequestException({
        message: 'That code does not match. Check and try again.',
        code: 'WRONG_CODE',
      });
    }

    if (consumeOnSuccess) {
      await this.dbService.db
        .delete(schema.verifications)
        .where(eq(schema.verifications.id, record.id));
    }
  }

  async signUp(name: string, email: string, pass: string, accountType?: string) {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Enter a valid email address.');
    }
    if (!pass || pass.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }

    const hasExplicitAccountType =
      accountType !== undefined && accountType !== null && accountType !== '';
    let resolvedAccountType: 'personal' | 'business' | null = null;
    if (hasExplicitAccountType) {
      if (accountType !== 'personal' && accountType !== 'business') {
        throw new BadRequestException('Invalid account type. Must be "personal" or "business".');
      }
      resolvedAccountType = accountType;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await this.dbService.db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      throw new BadRequestException({
        message: 'An account with this email address already exists.',
        code: 'EMAIL_EXISTS',
      });
    }

    const userId = crypto.randomUUID();
    const hashedPassword = await bcrypt.hash(pass, 10);

    await this.dbService.db.insert(schema.users).values({
      id: userId,
      name: name.trim(),
      email: normalizedEmail,
      emailVerified: hasExplicitAccountType,
      systemRole: 'user',
      accountType: resolvedAccountType,
    });

    await this.dbService.db.insert(schema.accounts).values({
      id: crypto.randomUUID(),
      userId,
      accountId: normalizedEmail,
      providerId: 'credential',
      password: hashedPassword,
    });

    if (resolvedAccountType === 'business') {
      await this.ensureBusinessOrganization(userId, name.trim());
    }

    if (!hasExplicitAccountType) {
      await this.createOtpRecord('email_otp', normalizedEmail, 10);
      return {
        requiresVerification: true,
        email: normalizedEmail,
        user: {
          id: userId,
          email: normalizedEmail,
          name: name.trim(),
          systemRole: 'user',
          accountType: null,
          business: null,
        },
        session: null,
      };
    }

    return this.signIn(normalizedEmail, pass);
  }

  async verifyEmailOtp(email: string, code: string) {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Enter a valid email address.');
    }
    const normalizedEmail = email.trim().toLowerCase();

    await this.verifyOtpRecord('email_otp', normalizedEmail, code, true);

    const [user] = await this.dbService.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (!user) {
      throw new BadRequestException({ message: 'Account not found.', code: 'EXPIRED' });
    }

    if (user.status === 'suspended' || user.status === 'deactivated') {
      throw new UnauthorizedException('Sign-in is temporarily restricted. Please contact support.');
    }

    await this.dbService.db
      .update(schema.users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(schema.users.id, user.id));

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.dbService.db.insert(schema.sessions).values({
      id: crypto.randomUUID(),
      userId: user.id,
      token,
      expiresAt,
      ipAddress: null,
      userAgent: null,
    });

    const resolvedAccountType = await resolveUserAccountType(this.dbService.db, user);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image || null,
        systemRole: user.systemRole,
        accountType: resolvedAccountType,
        business: user.business || null,
      },
      session: {
        token,
        expiresAt,
      },
    };
  }

  async resendEmailOtp(email: string) {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Enter a valid email address.');
    }
    const normalizedEmail = email.trim().toLowerCase();

    const [user] = await this.dbService.db
      .select({ id: schema.users.id, emailVerified: schema.users.emailVerified })
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (user && !user.emailVerified) {
      await this.createOtpRecord('email_otp', normalizedEmail, 10);
    }

    return { ok: true };
  }

  async requestPasswordReset(email: string) {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Enter a valid email address.');
    }
    const normalizedEmail = email.trim().toLowerCase();

    const [user] = await this.dbService.db
      .select({ id: schema.users.id, status: schema.users.status })
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (user && user.status !== 'suspended' && user.status !== 'deactivated') {
      await this.createOtpRecord('reset_otp', normalizedEmail, 15);
    }

    // Neutral response: never reveal whether the email exists
    return {
      ok: true,
      message: 'If an account exists for that email, you will get a code in a moment.',
    };
  }

  async resetPasswordWithOtp(email: string, code: string, newPassword: string) {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Enter a valid email address.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }
    const normalizedEmail = email.trim().toLowerCase();

    await this.verifyOtpRecord('reset_otp', normalizedEmail, code, true);

    const [user] = await this.dbService.db
      .select({ id: schema.users.id, status: schema.users.status })
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (!user) {
      throw new BadRequestException({ message: 'This code has expired. Request a new one.', code: 'EXPIRED' });
    }

    if (user.status === 'suspended' || user.status === 'deactivated') {
      throw new UnauthorizedException('Sign-in is temporarily restricted. Please contact support.');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const [existingCred] = await this.dbService.db
      .select({ id: schema.accounts.id })
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.userId, user.id),
          eq(schema.accounts.providerId, 'credential'),
        ),
      )
      .limit(1);

    if (existingCred) {
      const [updated] = await this.dbService.db
        .update(schema.accounts)
        .set({ password: hashedPassword, updatedAt: new Date() })
        .where(eq(schema.accounts.id, existingCred.id))
        .returning({ id: schema.accounts.id });
      if (!updated) throw new BadRequestException('Unable to reset password. Request a new code.');
    } else {
      await this.dbService.db.insert(schema.accounts).values({
        id: crypto.randomUUID(),
        userId: user.id,
        accountId: normalizedEmail,
        providerId: 'credential',
        password: hashedPassword,
      });
    }

    // Invalidate all existing sessions for this user after a password reset
    await this.dbService.db
      .delete(schema.sessions)
      .where(eq(schema.sessions.userId, user.id));

    // The credential is already committed. Delivery errors must not prompt a second reset.
    try {
      await this.emailService.sendPasswordResetConfirmation(normalizedEmail);
    } catch {
      this.logger.error('Password reset confirmation delivery failed.');
    }

    return { ok: true };
  }

  private async ensureBusinessOrganization(userId: string, ownerName: string) {
    try {
      const existingMembership = await this.dbService.db
        .select({ organizationId: schema.members.organizationId })
        .from(schema.members)
        .where(eq(schema.members.userId, userId))
        .limit(1);

      if (existingMembership.length > 0) return existingMembership[0].organizationId;

      const orgId = crypto.randomUUID();
      const orgName = `${ownerName}'s Business`;
      const slug = `biz-${userId.substring(0, 8)}-${Date.now().toString(36)}`;

      await this.dbService.db.insert(schema.organizations).values({
        id: orgId,
        name: orgName,
        slug,
      });

      await this.dbService.db.insert(schema.members).values({
        id: crypto.randomUUID(),
        organizationId: orgId,
        userId,
        role: 'owner',
        status: 'active',
      });

      return orgId;
    } catch (e) {
      this.logger.warn('Could not initialize default business organization:', e);
      return null;
    }
  }

  async setAccountType(userId: string, accountType: string) {
    if (accountType !== 'personal' && accountType !== 'business') {
      throw new BadRequestException('Invalid account type. Must be "personal" or "business".');
    }

    const [user] = await this.dbService.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('User account not found.');
    }

    if (user.accountType && user.accountType !== accountType) {
      if (user.accountType === 'personal' && accountType === 'business') {
        throw new BadRequestException(
          'Your account is registered as Personal. Please use the Business Upgrade flow to convert your account.',
        );
      }
      throw new BadRequestException('Account type is already configured and cannot be downgraded.');
    }

    if (!user.accountType) {
      await this.dbService.db
        .update(schema.users)
        .set({ accountType, updatedAt: new Date() })
        .where(eq(schema.users.id, userId));

      if (accountType === 'business') {
        await this.ensureBusinessOrganization(userId, user.name);
      }
    }

    return { accountType };
  }

  async upgradeToBusiness(userId: string, businessName?: string) {
    const [user] = await this.dbService.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('User account not found.');
    }

    await this.dbService.db
      .update(schema.users)
      .set({
        accountType: 'business',
        business: businessName?.trim() || user.business || null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));

    const orgId = await this.ensureBusinessOrganization(userId, businessName?.trim() || user.name);
    return { accountType: 'business', organizationId: orgId };
  }

  async signOut(token: string) {
    if (token) {
      await this.dbService.db
        .delete(schema.sessions)
        .where(eq(schema.sessions.token, token));
    }
    return { success: true };
  }

  async getSession(token: string) {
    if (!token) return null;

    const rows = await this.dbService.db
      .select({
        session: schema.sessions,
        user: schema.users,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
      .where(
        and(
          eq(schema.sessions.token, token),
          gt(schema.sessions.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (rows.length === 0) return null;

    const { session, user } = rows[0];
    if (user.status === 'suspended' || user.status === 'deactivated') {
      return null;
    }

    const resolvedAccountType = await resolveUserAccountType(this.dbService.db, user);

    return {
      session,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image || null,
        systemRole: user.systemRole,
        accountType: resolvedAccountType,
        business: user.business || null,
      },
    };
  }

  private resolveGoogleCallbackUrl(): string {
    const explicit = process.env.GOOGLE_CALLBACK_URL?.trim();
    if (explicit) return explicit;

    const backendUrl = process.env.BACKEND_URL?.trim().replace(/\/+$/, '');
    if (backendUrl) {
      return `${backendUrl}/api/auth/oauth/google/callback`;
    }

    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException(
        'Server configuration error: GOOGLE_CALLBACK_URL or BACKEND_URL must be configured in production.',
      );
    }

    return 'http://localhost:4000/api/auth/oauth/google/callback';
  }

  getGoogleAuthUrl(state?: string): string {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || clientId.trim() === '' || clientId === 'dummy-google-client-id') {
      return '';
    }

    const callbackUrl = this.resolveGoogleCallbackUrl();

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'consent',
      state: state || 'taptch_auth_state',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleGoogleOAuthCallback(code: string) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const callbackUrl = this.resolveGoogleCallbackUrl();

    if (!clientId || !clientSecret) {
      this.logger.warn('Google OAuth is not configured with client credentials.');
      throw new BadRequestException(
        'Google OAuth credentials are not fully configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
      );
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      throw new BadRequestException(`Google OAuth exchange failed: ${err}`);
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;
    const accessToken = tokenData.access_token;

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userInfoRes.ok) {
      throw new BadRequestException('Failed to retrieve user profile from Google.');
    }
    const googleUser = await userInfoRes.json();
    return this.findOrCreateGoogleUser(googleUser, { idToken, accessToken });
  }

  async verifyGoogleIdToken(idToken: string) {
    if (!idToken) throw new BadRequestException('Google ID token is required.');

    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!res.ok) {
      throw new BadRequestException('Invalid or expired Google credential token.');
    }
    const payload = await res.json();
    if (!payload.email || !payload.sub) {
      throw new BadRequestException('Malformed Google user token received.');
    }

    return this.findOrCreateGoogleUser(
      {
        sub: payload.sub,
        email: payload.email,
        name: payload.name || payload.email.split('@')[0],
        picture: payload.picture,
      },
      { idToken },
    );
  }

  private async findOrCreateGoogleUser(
    googleUser: { sub: string; email: string; name?: string; picture?: string },
    tokens: { idToken?: string; accessToken?: string },
  ) {
    const normalizedEmail = googleUser.email.trim().toLowerCase();

    // 1. Check if user already exists
    const [existingUser] = await this.dbService.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    let userId: string;
    let systemRole = 'user';

    if (existingUser) {
      userId = existingUser.id;
      systemRole = existingUser.systemRole || 'user';

      if (existingUser.status === 'suspended' || existingUser.status === 'deactivated') {
        throw new UnauthorizedException('Sign-in is temporarily restricted. Please contact support.');
      }

      await this.dbService.db
        .update(schema.users)
        .set({
          emailVerified: true,
          image: existingUser.image || googleUser.picture || null,
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, userId));
    } else {
      userId = crypto.randomUUID();
      await this.dbService.db.insert(schema.users).values({
        id: userId,
        name: googleUser.name?.trim() || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        emailVerified: true,
        image: googleUser.picture || null,
        systemRole: 'user',
        accountType: null,
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // 2. Link or update accounts record
    const [existingAccount] = await this.dbService.db
      .select()
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.userId, userId),
          eq(schema.accounts.providerId, 'google'),
        ),
      )
      .limit(1);

    if (existingAccount) {
      await this.dbService.db
        .update(schema.accounts)
        .set({
          accountId: googleUser.sub,
          idToken: tokens.idToken || null,
          accessToken: tokens.accessToken || null,
          updatedAt: new Date(),
        })
        .where(eq(schema.accounts.id, existingAccount.id));
    } else {
      await this.dbService.db.insert(schema.accounts).values({
        id: crypto.randomUUID(),
        accountId: googleUser.sub,
        providerId: 'google',
        userId,
        idToken: tokens.idToken || null,
        accessToken: tokens.accessToken || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // 3. Issue session
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.dbService.db.insert(schema.sessions).values({
      id: crypto.randomUUID(),
      userId,
      token,
      expiresAt,
      ipAddress: null,
      userAgent: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const resolvedAccountType = existingUser
      ? await resolveUserAccountType(this.dbService.db, existingUser)
      : null;

    return {
      user: {
        id: userId,
        email: normalizedEmail,
        name: googleUser.name || normalizedEmail,
        systemRole,
        accountType: resolvedAccountType,
        business: existingUser?.business || null,
      },
      session: {
        token,
        expiresAt,
      },
    };
  }
}

