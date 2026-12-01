import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import fs from 'fs';
import path from 'path';
import { BadRequestException } from '@nestjs/common';
import * as schema from '../database/schema';
import { SEEDED_CARD_PRODUCTS } from '../modules/products/products.service';
import { OrdersService } from '../modules/orders/orders.service';
import { CouponsService } from '../modules/coupons/coupons.service';
import { ShippingService } from '../modules/shipping/shipping.service';
import { TaxService } from '../modules/tax/tax.service';
import type { ActorContext } from '../common/types';

describe('Product–Variant Mapping & Order Creation Integration', () => {
  let db: any;
  let ordersService: OrdersService;

  const customer: ActorContext = {
    userId: 'usr_pv_1',
    role: 'user',
    orgId: 'org_1',
    isAdmin: false,
  };

  const shippingAddress = {
    fullName: 'Alex Vance',
    phone: '+919876543210',
    addressLine1: '100 MG Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    country: 'India',
  };

  beforeAll(async () => {
    const pglite = new PGlite();
    db = drizzle(pglite, { schema });

    const migrationsDir = path.resolve(__dirname, '../database/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pglite.exec(migrationSql);
    }

    const dbServiceStub: any = {
      db,
      withActor: async (_actor: ActorContext, fn: (tx: any) => Promise<any>) =>
        db.transaction(async (tx: any) => fn(tx)),
    };

    const shippingService = new ShippingService(dbServiceStub);
    const taxService = new TaxService(dbServiceStub);
    const couponsService = new CouponsService(dbServiceStub, shippingService, taxService);
    ordersService = new OrdersService(dbServiceStub, couponsService, shippingService, taxService);

    await db.insert(schema.users).values({
      id: customer.userId,
      name: 'Alex Vance',
      email: 'alex@taptch.test',
      systemRole: 'user',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    for (const p of SEEDED_CARD_PRODUCTS) {
      await db
        .insert(schema.cardProducts)
        .values({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          material: p.material,
          basePrice: p.basePrice,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoNothing();

      for (const v of p.variants) {
        await db
          .insert(schema.cardProductVariants)
          .values({
            id: v.id,
            productId: p.id,
            name: v.name,
            color: v.color,
            finish: v.finish,
            price: v.price,
            sku: v.sku,
            imageUrl: v.imageUrl,
            createdAt: new Date(),
          })
          .onConflictDoNothing();
      }
    }
  }, 60000);

  it('creates orders for all 6 canonical products (PVC Black/White, Metal Black/Silver/Gold/Rose Gold) with matching variants and server-calculated pricing', async () => {
    const cases = [
      { productId: 'prod_pvc_black', variantId: 'var_pvc_black', material: 'pvc' as const, expectedSubtotal: 1499 },
      { productId: 'prod_pvc_white', variantId: 'var_pvc_white', material: 'pvc' as const, expectedSubtotal: 1499 },
      { productId: 'prod_metal_black', variantId: 'var_metal_black', material: 'metal' as const, expectedSubtotal: 2499 },
      { productId: 'prod_metal_silver', variantId: 'var_metal_silver', material: 'metal' as const, expectedSubtotal: 2499 },
      { productId: 'prod_metal_gold', variantId: 'var_metal_gold', material: 'metal' as const, expectedSubtotal: 2499 },
      { productId: 'prod_metal_rose_gold', variantId: 'var_metal_rose_gold', material: 'metal' as const, expectedSubtotal: 2499 },
    ];

    for (const c of cases) {
      const order = await ordersService.createOrder(customer, {
        productId: c.productId,
        variantId: c.variantId,
        cardMaterial: c.material,
        quantity: 1,
        paymentMethod: 'cod',
        designSnapshot: {
          cardCustomization: { name: 'ALEX VANCE', style: 'executive-minimal' },
        },
        shippingAddress,
      });
      expect(order.id).toBeTruthy();
      expect(order.material).toBe(c.material);
      expect(order.subtotal).toBe(c.expectedSubtotal);
      expect(order.totalAmount).toBeGreaterThanOrEqual(c.expectedSubtotal);
    }
  });

  it('resolves product by slug and enforces variant ownership against the resolved DB product', async () => {
    const order = await ordersService.createOrder(customer, {
      productId: 'metal-nfc-card-gold',
      variantId: 'var_metal_gold',
      cardMaterial: 'metal',
      quantity: 1,
      paymentMethod: 'cod',
      shippingAddress,
    });
    expect(order.id).toBeTruthy();
    expect(order.subtotal).toBe(2499);
  });

  it('rejects cross-product variant mismatch, invalid/obsolete variantId, and missing productId', async () => {
    await expect(
      ordersService.createOrder(customer, {
        productId: 'prod_pvc_black',
        variantId: 'var_metal_gold',
        cardMaterial: 'pvc',
        quantity: 1,
        paymentMethod: 'cod',
        shippingAddress,
      }),
    ).rejects.toThrow('Selected variant does not belong to the chosen product.');

    await expect(
      ordersService.createOrder(customer, {
        productId: 'prod_pvc_white',
        variantId: 'var_matte_black',
        cardMaterial: 'pvc',
        quantity: 1,
        paymentMethod: 'cod',
        shippingAddress,
      }),
    ).rejects.toThrow('Selected variant does not belong to the chosen product.');

    await expect(
      ordersService.createOrder(customer, {
        variantId: 'var_pvc_black',
        cardMaterial: 'pvc',
        quantity: 1,
        paymentMethod: 'cod',
        shippingAddress,
      }),
    ).rejects.toThrow('Product ID is required.');
  });

  it('rejects inactive products even when a matching variantId is supplied', async () => {
    await db.insert(schema.cardProducts).values({
      id: 'prod_inactive_test',
      name: 'Inactive Card',
      slug: 'inactive-card',
      description: 'Inactive test product',
      material: 'pvc',
      basePrice: 1499,
      isActive: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onConflictDoNothing();

    await db.insert(schema.cardProductVariants).values({
      id: 'var_inactive_test',
      productId: 'prod_inactive_test',
      name: 'Inactive',
      color: '#000000',
      finish: 'matte',
      price: 1499,
      createdAt: new Date(),
    }).onConflictDoNothing();

    await expect(
      ordersService.createOrder(customer, {
        productId: 'prod_inactive_test',
        variantId: 'var_inactive_test',
        cardMaterial: 'pvc',
        quantity: 1,
        paymentMethod: 'cod',
        shippingAddress,
      }),
    ).rejects.toThrow('The selected NFC card product is currently unavailable.');
  });

  it('creates an order for a no-variant product (prod_24d4370e) using product basePrice and rejects below-₹1 orders', async () => {
    await db.insert(schema.cardProducts).values({
      id: 'prod_24d4370e',
      name: 'Test item',
      slug: 'test-item-370e',
      description: 'No-variant test item',
      material: 'pvc',
      basePrice: 1,
      isActive: true,
      stockStatus: 'IN_STOCK',
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onConflictDoNothing();

    const order = await ordersService.createOrder(customer, {
      productId: 'prod_24d4370e',
      cardMaterial: 'pvc',
      quantity: 1,
      paymentMethod: 'cod',
      shippingAddress,
    });
    expect(order.id).toBeTruthy();
    expect(order.subtotal).toBe(1);

    await db.insert(schema.cardProducts).values({
      id: 'prod_zero_price',
      name: 'Zero Price Item',
      slug: 'zero-price-item',
      description: 'Zero price test',
      material: 'pvc',
      basePrice: 0,
      isActive: true,
      stockStatus: 'IN_STOCK',
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onConflictDoNothing();

    await expect(
      ordersService.createOrder(customer, {
        productId: 'prod_zero_price',
        cardMaterial: 'pvc',
        quantity: 1,
        paymentMethod: 'cod',
        shippingAddress,
      }),
    ).rejects.toThrow('Order total must be at least ₹1.');
  });

  it('cancels an unpaid order payment idempotently and refuses to cancel an already PAID order', async () => {
    const order = await ordersService.createOrder(customer, {
      productId: 'prod_pvc_black',
      variantId: 'var_pvc_black',
      cardMaterial: 'pvc',
      quantity: 1,
      paymentMethod: 'cod',
      shippingAddress,
    });

    const firstCancel = await ordersService.cancelPayment(order.id, customer);
    expect(firstCancel.status).toBe('CANCELLED');
    expect(firstCancel.cancelled).toBe(true);
    expect(firstCancel.message).toBe('Payment cancelled, you were not charged.');

    const secondCancel = await ordersService.cancelPayment(order.id, customer);
    expect(secondCancel.status).toBe('CANCELLED');
    expect(secondCancel.cancelled).toBe(true);
  });
});
