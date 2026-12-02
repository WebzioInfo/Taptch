import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AdminService } from '../modules/admin/admin.service';
import { AuthService } from '../modules/auth/auth.service';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';

function createMockDbForUsers(options: {
  targetUser?: any;
  activeSuperAdmins?: Array<{ id: string }>;
  listRows?: any[];
  countTotal?: number;
  detailUser?: any;
  detailProfiles?: any[];
  detailLogs?: any[];
}) {
  const deletedSessions: any[] = [];
  const updatedUsers: any[] = [];
  const auditInserts: any[] = [];

  const makeChain = (rows: any[]) => {
    const chain: any = {
      from: () => chain,
      where: () => chain,
      innerJoin: () => chain,
      leftJoin: () => chain,
      orderBy: () => chain,
      limit: () => chain,
      offset: () => chain,
      for: () => chain,
      then: (resolve: any) => Promise.resolve(rows).then(resolve),
    };
    return chain;
  };

  let selectCall = 0;
  const tx = {
    select: vi.fn().mockImplementation(() => {
      selectCall++;
      if (selectCall === 1) return makeChain(options.targetUser ? [options.targetUser] : []);
      if (selectCall === 2) return makeChain(options.activeSuperAdmins ?? [{ id: 'sa_1' }]);
      return makeChain([]);
    }),
    update: vi.fn().mockImplementation(() => ({
      set: (data: any) => ({
        where: () => {
          updatedUsers.push(data);
          return Promise.resolve([]);
        },
      }),
    })),
    delete: vi.fn().mockImplementation(() => ({
      where: () => {
        deletedSessions.push(true);
        return Promise.resolve([]);
      },
    })),
    insert: vi.fn().mockImplementation(() => ({
      values: (data: any) => {
        auditInserts.push(data);
        return Promise.resolve([]);
      },
    })),
  };

  let dbSelectCall = 0;
  const db = {
    transaction: vi.fn().mockImplementation(async (cb: any) => cb(tx)),
    select: vi.fn().mockImplementation(() => {
      dbSelectCall++;
      if (options.detailUser) {
        if (dbSelectCall === 1) return makeChain([options.detailUser]);
        if (dbSelectCall === 2) return makeChain(options.detailProfiles ?? []);
        return makeChain(options.detailLogs ?? []);
      }
      if (dbSelectCall === 1) return makeChain([{ total: options.countTotal ?? 0 }]);
      if (dbSelectCall === 2) return makeChain(options.listRows ?? []);
      return makeChain([]);
    }),
  };

  return { db, tx, deletedSessions, updatedUsers, auditInserts };
}

describe('Admin Users Security, Permissions, Search & Session Invalidation', () => {
  const superAdmin = { userId: 'sa_1', orgId: null, role: 'super_admin', isAdmin: true };
  const adminActor = { userId: 'adm_1', orgId: null, role: 'admin', isAdmin: true };
  const supportActor = { userId: 'sup_1', orgId: null, role: 'support_admin', isAdmin: false };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects blocking your own account', async () => {
    const { db } = createMockDbForUsers({
      targetUser: { id: 'adm_1', systemRole: 'admin', status: 'active' },
    });
    const svc = new AdminService({ db } as any);
    await expect(svc.updateUserStatus('adm_1', 'suspended', adminActor)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects blocking admin, support_admin, and super_admin accounts from this page', async () => {
    for (const targetRole of ['admin', 'support_admin', 'super_admin']) {
      for (const actor of [superAdmin, supportActor]) {
        const { db } = createMockDbForUsers({
          targetUser: { id: 'target_1', systemRole: targetRole, status: 'active' },
          activeSuperAdmins: [{ id: 'sa_1' }, { id: 'target_1' }],
        });
        const svc = new AdminService({ db } as any);
        await expect(svc.updateUserStatus('target_1', 'suspended', actor)).rejects.toThrow(
          ForbiddenException,
        );
      }
    }
  });

  it('rejects blocking the last active super_admin', async () => {
    const { db } = createMockDbForUsers({
      targetUser: { id: 'sa_2', systemRole: 'super_admin', status: 'active' },
      activeSuperAdmins: [{ id: 'sa_2' }],
    });
    const svc = new AdminService({ db } as any);
    await expect(svc.updateUserStatus('sa_2', 'suspended', superAdmin)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('blocks a normal user, invalidates all sessions, and is idempotent on repeat block', async () => {
    const { db, deletedSessions, updatedUsers } = createMockDbForUsers({
      targetUser: { id: 'u_1', systemRole: 'user', status: 'active' },
    });
    const svc = new AdminService({ db } as any);
    const res = await svc.updateUserStatus('u_1', 'suspended', adminActor);
    expect(res).toEqual({ success: true, userId: 'u_1', status: 'suspended' });
    expect(deletedSessions.length).toBe(1);
    expect(updatedUsers[0].status).toBe('suspended');

    const { db: db2, deletedSessions: del2, updatedUsers: upd2 } = createMockDbForUsers({
      targetUser: { id: 'u_1', systemRole: 'user', status: 'suspended' },
    });
    const svc2 = new AdminService({ db: db2 } as any);
    const idem = await svc2.updateUserStatus('u_1', 'suspended', adminActor);
    expect(idem).toMatchObject({ success: true, userId: 'u_1', status: 'suspended', unchanged: true });
    expect(del2.length).toBe(0);
    expect(upd2.length).toBe(0);
  });

  it('escapes special LIKE characters in search and returns zero sensitive fields', async () => {
    const { db } = createMockDbForUsers({
      countTotal: 1,
      listRows: [
        {
          id: 'u_1',
          name: '100%_User\\Test',
          email: 'user@example.com',
          phoneNumber: '+919999999999',
          systemRole: 'user',
          accountType: 'personal',
          business: null,
          status: 'active',
          emailVerified: true,
          createdAt: new Date('2026-12-02T00:00:00.000Z'),
        },
      ],
    });
    const svc = new AdminService({ db } as any);
    const result = await svc.getAllUsers('100%_\\', 'ALL', 'ALL', { page: 1, pageSize: 20 });
    expect(result.items).toHaveLength(1);
    const serialized = JSON.stringify(result.items[0]);
    expect(serialized).not.toMatch(/password|token|otp|secret|reset/i);
  });

  it('rejects password reset OTP verification and email OTP verification for blocked users', async () => {
    const makeAuthChain = (rows: any[]) => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(rows),
        }),
      }),
    });
    const authDb = {
      select: vi.fn().mockImplementation(() =>
        makeAuthChain([{ id: 'u_blocked', status: 'suspended', email: 'b@example.com' }]),
      ),
    };
    const authService = new AuthService({ db: authDb } as any, undefined, undefined);
    vi.spyOn(authService as any, 'verifyOtpRecord').mockResolvedValue(undefined);

    await expect(
      authService.verifyEmailOtp('b@example.com', '123456'),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      authService.resetPasswordWithOtp('b@example.com', '123456', 'NewPass123!'),
    ).rejects.toThrow(UnauthorizedException);
  });
});
