import { beforeAll, afterAll, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from '../database/schema';
import { TemplatesService } from '../modules/templates/templates.service';
import { ProfilesService, assertSignatureAudience } from '../modules/profiles/profiles.service';
import { EntitlementsService } from '../modules/entitlements/entitlements.service';
import { AdminService } from '../modules/admin/admin.service';
import { ActivityLogService } from '../modules/admin/activity-log.service';
import { visitingPdf, visitingVCard } from '../modules/profiles/visiting-card';

const pg = new PGlite();
const db = drizzle(pg, { schema });
const store: any = { db, withActor: (_: unknown, fn: any) => db.transaction(fn) };
const cache: any = { get: async () => null, set: async () => {}, del: async () => {} };
const profiles = new ProfilesService(store, cache, new EntitlementsService(store));
const admin = new AdminService(store, cache, new ActivityLogService(store));
const actor = { userId: 'demo-owner', role: 'user' as const, orgId: null, isAdmin: false };

beforeAll(async () => {
  const dir = path.resolve(__dirname, '../database/migrations');
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort())
    await pg.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
  await db.insert(schema.users).values({ id: actor.userId, accountType: 'personal', name: 'Owner', email: 'owner@example.com' });
}, 60000);
afterAll(() => pg.close());

it('registers two examples per audience with working mobile downloads', async () => {
  const templates = new TemplatesService(store);
  const offlinePath = path.resolve(__dirname, '../../../frontend/src/modules/templates/offline-examples.json');
  const offline = fs.existsSync(offlinePath) ? JSON.parse(fs.readFileSync(offlinePath, 'utf8')) : null;
  const rows = await db.select().from(schema.templates);
  for (const accountType of ['personal','company','business'] as const) {
    const designs = (await templates.findAll({ accountType })).filter(t => t.demoProfile);
    expect(designs).toHaveLength(2);
    for (const t of designs) {
      expect(rows.some(r => r.id === t.id && r.isActive)).toBe(true);
      const p = t.demoProfile!;
      if (offline) expect(offline[t.id]).toEqual(JSON.parse(JSON.stringify(p)));
      expect(visitingVCard(p)).toContain('VERSION:3.0\r\n');
      expect(visitingVCard({...p, displayName:'Demo\r\nX-FAKE:1'})).not.toContain('\r\nX-FAKE');
      const pdf = (await visitingPdf(p)).toString('latin1');
      expect(pdf).toContain('/MediaBox [0 0 405 720]');
      expect(pdf).toContain('/URI');
    }
  }
  expect(() => assertSignatureAudience('staff-slate','business','company')).toThrow();
  expect(() => assertSignatureAudience('company-atlas','personal','')).toThrow();
});

it('blocks paused accounts, counts successful creations and aggregates traffic', async () => {
  const limit = { quota: 1, expiresAt: new Date(Date.now() + 864000000).toISOString(), enabled: false };
  await admin.saveResellerLimit(actor.userId, actor, limit);
  const data = { slug: 'demo-owner', displayName: 'Owner', templateId: 'personal-lumen', profileType: 'personal' };
  await expect(profiles.create(actor, data)).rejects.toThrow(/reseller|quota|agent/i);
  await admin.saveResellerLimit(actor.userId, actor, {...limit, enabled:true});
  const created = await profiles.create(actor, data);
  expect(created.templateId).toBe(data.templateId);
  expect((await admin.resellerLimit(actor.userId))?.used).toBe(1);
  await expect(profiles.findPublicCard(data.slug)).rejects.toThrow(/unavailable/);
  await db.update(schema.profiles).set({ status: 'PUBLISHED' }).where(eq(schema.profiles.id, created.id));
  for (let i=0; i<2; i++) await profiles.recordProfileAction(data.slug,'view','qr');

  expect(await profiles.profileMetrics(actor, created.id)).toEqual([{ action:'view',source:'qr',total:2 }]);
});

it('creates all six drafts, pairing each staff member with the correct business', async () => {
  const examples = (await new TemplatesService(store).findAll()).flatMap(t => t.demoProfile ? [t.demoProfile] : []);
  const owners = new Map<string, string>();
  for (const p of examples) {
    const group = p.company?.name || p.slug;
    if (!owners.has(group)) {
      const id = 'owner-' + p.slug;
      await db.insert(schema.users).values({ id, name: group, email: p.email, accountType: p.company ? 'business' : 'personal' });
      if (p.company) await db.insert(schema.companies).values({ id: 'org-' + id, businessAccountId: id, name: group });
      owners.set(group,id);
    }
    const userId = owners.get(group)!;
    // Gallery portraits are bundled assets. A saved employee avatar requires an uploaded URL.
    const draft = await profiles.create({ ...actor, userId }, { ...p, avatarUrl: undefined, slug: 'example-' + p.slug });
    expect(draft.templateId).toBe(p.templateId);
    if (p.company) {
      expect(draft.companyId).toBe('org-' + userId);
      expect(draft.businessProfileType).toBe(p.businessProfileType);
    }
  }
  expect(owners.size).toBe(4);
}, 30000);
