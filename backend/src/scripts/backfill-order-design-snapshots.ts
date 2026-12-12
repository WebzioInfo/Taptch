import * as path from 'path';
import * as dotenv from 'dotenv';
import postgres = require('postgres');
import { drizzle } from 'drizzle-orm/postgres-js';
import { eq, inArray } from 'drizzle-orm';
import * as schema from '../database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function hasRealDesignSnapshot(rawJson: string | null | undefined): boolean {
  if (!rawJson || !rawJson.trim()) return false;
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return false;
    const obj = parsed as Record<string, unknown>;
    if (obj.front && typeof obj.front === 'object') return true;
    if (obj.simpleCard && typeof obj.simpleCard === 'object') return true;
    if (typeof obj.frontCanvasJson === 'string' && obj.frontCanvasJson.trim().length > 2) return true;
    if (typeof obj.backCanvasJson === 'string' && obj.backCanvasJson.trim().length > 2) return true;
    if (typeof obj.cardName === 'string' && obj.cardName.trim().length > 0) return true;
    return false;
  } catch {
    return false;
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured in backend/.env');
  }

  const sql = postgres(databaseUrl, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  try {
    // 1. Ensure lookup indexes exist safely & idempotently
    await sql`CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_order_items_design_id ON order_items (design_id)`;

    const allItems = await db.select().from(schema.orderItems);
    let alreadyHasSnapshot = 0;
    let noLinkedDesign = 0;
    let missingDesignRecord = 0;
    let backfilled = 0;

    const candidateItems = allItems.filter((item) => {
      if (hasRealDesignSnapshot(item.designSnapshotJson)) {
        alreadyHasSnapshot += 1;
        return false;
      }
      if (!item.designId) {
        noLinkedDesign += 1;
        return false;
      }
      return true;
    });

    const designIds = Array.from(
      new Set(candidateItems.map((it) => it.designId).filter((id): id is string => Boolean(id))),
    );

    const designsMap = new Map<string, typeof schema.cardDesigns.$inferSelect>();
    if (designIds.length > 0) {
      const designs = await db
        .select()
        .from(schema.cardDesigns)
        .where(inArray(schema.cardDesigns.id, designIds));
      for (const d of designs) {
        designsMap.set(d.id, d);
      }
    }

    for (const item of candidateItems) {
      const design = item.designId ? designsMap.get(item.designId) : undefined;
      if (!design) {
        missingDesignRecord += 1;
        continue;
      }

      const snapshotPayload = JSON.stringify({
        designId: design.id,
        name: design.name,
        productId: design.productId,
        templateId: design.templateId,
        variantId: design.variantId,
        frontCanvasJson: design.frontCanvasJson,
        backCanvasJson: design.backCanvasJson,
        previewUrl: design.previewUrl,
        backPreviewUrl: design.backPreviewUrl,
        backfilledAt: new Date().toISOString(),
        version: '1.0-backfill',
      });

      if (!dryRun) {
        await db
          .update(schema.orderItems)
          .set({
            designSnapshotJson: snapshotPayload,
            designPreviewUrl: item.designPreviewUrl || design.previewFrontUrl || design.previewUrl || null,
            backPreviewUrl: item.backPreviewUrl || design.previewBackUrl || design.backPreviewUrl || null,
            previewFrontUrl: item.previewFrontUrl || design.previewFrontUrl || design.previewUrl || null,
            previewBackUrl: item.previewBackUrl || design.previewBackUrl || design.backPreviewUrl || null,
          })
          .where(eq(schema.orderItems.id, item.id));
      }
      backfilled += 1;
    }

    console.log(
      JSON.stringify(
        {
          dryRun,
          scannedOrderItems: allItems.length,
          alreadyHasSnapshot,
          noLinkedDesign,
          missingDesignRecord,
          backfilled,
        },
        null,
        2,
      ),
    );
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error('[backfill-order-design-snapshots] Failed:', err);
  process.exit(1);
});
