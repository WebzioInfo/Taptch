import * as path from 'path';
import * as crypto from 'crypto';
import * as dotenv from 'dotenv';
import postgres = require('postgres');
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured in backend/.env');
  }

  const sql = postgres(databaseUrl, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  try {
    // 1. Create product_images table & index idempotently
    await sql`
      CREATE TABLE IF NOT EXISTS product_images (
        id varchar(64) PRIMARY KEY,
        product_id varchar(64) NOT NULL REFERENCES card_products(id) ON DELETE CASCADE,
        url text NOT NULL,
        storage_key varchar(256),
        position integer NOT NULL DEFAULT 0,
        is_primary boolean NOT NULL DEFAULT false,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_product_images_product_pos
      ON product_images (product_id, position)
    `;

    // 2. Make unused colour columns nullable without dropping existing data
    await sql`ALTER TABLE card_products ALTER COLUMN color_name DROP NOT NULL`;
    await sql`ALTER TABLE card_products ALTER COLUMN color DROP NOT NULL`;
    await sql`ALTER TABLE card_product_variants ALTER COLUMN color DROP NOT NULL`;

    // 3. Migrate existing card_products.image_url -> first primary row in product_images
    const products = await db.select().from(schema.cardProducts);
    const existingImages = await db.select().from(schema.productImages);
    const productsWithImages = new Set(existingImages.map((img) => img.productId));

    let migratedCount = 0;
    let skippedAlreadyHasImages = 0;
    let skippedNoImage = 0;

    for (const prod of products) {
      if (productsWithImages.has(prod.id)) {
        skippedAlreadyHasImages += 1;
        continue;
      }
      const url = prod.imageUrl?.trim();
      if (!url) {
        skippedNoImage += 1;
        continue;
      }

      if (!dryRun) {
        await db.insert(schema.productImages).values({
          id: `pimg_${crypto.randomUUID().slice(0, 12)}`,
          productId: prod.id,
          url,
          storageKey: null,
          position: 0,
          isPrimary: true,
        });
      }
      migratedCount += 1;
    }

    console.log(
      JSON.stringify(
        {
          dryRun,
          scannedProducts: products.length,
          migratedCount,
          skippedAlreadyHasImages,
          skippedNoImage,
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
  console.error('[migrate-product-images] Failed:', err);
  process.exit(1);
});
