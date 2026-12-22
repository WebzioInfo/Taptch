import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as path from 'path';
import * as dotenv from 'dotenv';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { eq, inArray } from 'drizzle-orm';
import { BadRequestException, ConflictException } from '@nestjs/common';
import * as schema from '../database/schema';
import { AdminService } from '../modules/admin/admin.service';
import { TemplatesService, PUBLIC_TEMPLATES_CACHE_KEYS } from '../modules/templates/templates.service';
import { compileProfileTemplate } from '../modules/templates/template-compiler';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('Profile Templates Stitch API & Caching Integration', () => {
  let sql: postgres.Sql;
  let db: any;
  let adminService: AdminService;
  let templatesService: TemplatesService;
  const cacheStore = new Map<string, string>();
  const createdTemplateIds: string[] = [];

  const adminActor: any = {
    userId: 'usr-superadmin-001',
    role: 'super_admin',
    isAdmin: true,
  };

  beforeAll(async () => {
    sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 3 });
    db = drizzle(sql, { schema });

    const dbService = { db } as any;
    const redisService = {
      get: async (k: string) => cacheStore.get(k) ?? null,
      set: async (k: string, v: string) => {
        cacheStore.set(k, v);
      },
      del: async (k: string) => {
        cacheStore.delete(k);
      },
    } as any;

    adminService = new AdminService(
      dbService,
      redisService,
    );
    templatesService = new TemplatesService(dbService, redisService);
  });

  afterAll(async () => {
    if (createdTemplateIds.length > 0 && db) {
      await db.delete(schema.templates).where(inArray(schema.templates.id, createdTemplateIds));
    }
    if (sql) await sql.end();
  });

  it('detects compile syntax error line and recovers cleanly', () => {
    const bad = compileProfileTemplate({
      html: '<div>\n  <h1>{{displayName}}</h1>\n  {{#if bio}}\n  <p>{{bio}}</p>\n</div>',
      css: '',
    });
    expect(bad.errors.length).toBeGreaterThan(0);
    expect(bad.errorLine).toBe(3);

    const good = compileProfileTemplate({
      html: '<div>\n  <h1>{{displayName}}</h1>\n  {{#if bio}}\n  <p>{{bio}}</p>\n  {{/if}}\n</div>',
      css: '',
    });
    expect(good.errors).toEqual([]);
    expect(good.errorLine).toBeNull();
  });

  it('validates upload extension, 2MB limit, and sanitizes scripts', () => {
    expect(() =>
      adminService.validateTemplateUpload({
        fileName: 'malicious.js',
        content: 'alert(1)',
      }),
    ).toThrow(BadRequestException);

    const oversize = 'a'.repeat(2 * 1024 * 1024 + 50);
    expect(() =>
      adminService.validateTemplateUpload({
        fileName: 'big.html',
        content: oversize,
      }),
    ).toThrow(BadRequestException);

    const clean = adminService.validateTemplateUpload({
      fileName: 'card.html',
      content: '<div>{{displayName}}<script>alert(1)</script></div>',
    });
    expect(clean.target).toBe('html');
    expect(clean.sanitizedContent).not.toContain('<script');
    expect(clean.warnings.length).toBeGreaterThan(0);
  });

  it('supports create, name check, draft edit, publish, transactional rollback, cache invalidation, and soft delete', async () => {
    const uniqueName = `Stitch Test Template ${Date.now()}`;
    const checkBefore = await adminService.checkTemplateName(uniqueName);
    expect(checkBefore.available).toBe(true);

    const created = await adminService.createTemplate(
      {
        name: uniqueName,
        description: 'Integration test template',
        category: 'luxury',
        templateType: 'PERSONAL',
        htmlContent: '<div class="v1">{{displayName}}</div>',
        cssContent: '.v1 { color: #fff; }',
        publishImmediately: true,
      },
      adminActor,
    );
    createdTemplateIds.push(created.id);

    const checkDup = await adminService.checkTemplateName(uniqueName);
    expect(checkDup.available).toBe(false);

    // Warm public cache
    const pubList1 = await templatesService.findAll({ accountType: 'personal' });
    expect(pubList1.some((t) => t.id === created.id)).toBe(true);
    const personalCacheKey = 'public_templates:v3:account:personal';
    expect(cacheStore.has(personalCacheKey)).toBe(true);

    // Edit source -> creates v2 draft while keeping v1 published
    const updatedV2 = await adminService.updateTemplate(
      created.id,
      {
        htmlContent: '<div class="v2">{{displayName}}</div>',
        cssContent: '.v2 { color: #d4af37; }',
        changeNotes: 'Updated to v2',
      },
      adminActor,
    );
    expect(updatedV2.currentVersion).toBe(2);
    expect(cacheStore.has(personalCacheKey)).toBe(false);

    // Publish v2
    const publishedV2 = await adminService.publishTemplate(created.id, 2, adminActor);
    expect(publishedV2.publishedVersion).toBe(2);

    // Rollback to v1 -> creates v3 transactionally with v1 content
    const rolledBack = await adminService.rollbackTemplate(
      created.id,
      1,
      'Revert to v1',
      adminActor,
    );
    expect(rolledBack.currentVersion).toBe(3);
    expect(rolledBack.htmlContent).toContain('class="v1"');

    // Soft delete
    const delRes = await adminService.deleteTemplate(created.id, adminActor);
    expect(delRes.deleted).toBe(true);

    const [dbRow] = await db
      .select()
      .from(schema.templates)
      .where(eq(schema.templates.id, created.id))
      .limit(1);
    expect(dbRow).toBeTruthy();
    expect(dbRow.deletedAt).not.toBeNull();
    expect(dbRow.isActive).toBe(false);

    // Public list excludes soft-deleted template
    const pubListAfterDelete = await templatesService.findAll({ accountType: 'personal' });
    expect(pubListAfterDelete.some((t) => t.id === created.id)).toBe(false);
    expect([...PUBLIC_TEMPLATES_CACHE_KEYS].sort()).toEqual([
      'public_templates:v3:all',
      ...['personal', 'business', 'company'].flatMap(account => [
        `public_templates:v3:account:${account}`,
        `public_templates:v3:type:${account.toUpperCase()}`,
      ]),
    ].sort());
  });
});
