import { z } from 'zod/v3';

const HEX_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

export function normalizeHexColor(val: string): string {
  const trimmed = val.trim();
  if (trimmed.length === 4) {
    return (
      '#' +
      trimmed[1] +
      trimmed[1] +
      trimmed[2] +
      trimmed[2] +
      trimmed[3] +
      trimmed[3]
    ).toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function isValidProductImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:')) {
    return false;
  }
  if (trimmed.startsWith('/products/') || trimmed.startsWith('/assets/')) {
    return trimmed.length > '/products/'.length;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const colorHexSchema = z
  .string()
  .trim()
  .regex(HEX_REGEX, 'Colour hex must be a valid #RRGGBB or #RGB code.')
  .transform(normalizeHexColor);

const imageUrlSchema = z
  .string()
  .trim()
  .max(1000, 'Image URL must be at most 1000 characters.')
  .refine(isValidProductImageUrl, {
    message: 'Image URL must be a valid http(s) URL or /products/ path.',
  });

export const productImageInputSchema = z.object({
  id: z.string().trim().max(64).optional(),
  url: imageUrlSchema,
  storageKey: z.string().trim().max(256).nullable().optional(),
});

export const createAdminProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Product name must be at least 2 characters.')
    .max(128, 'Product name must be at most 128 characters.'),
  material: z.enum(['pvc', 'metal']),
  finish: z.string().trim().max(64).optional(),
  colorName: z.string().trim().max(64).nullable().optional(),
  color: colorHexSchema.nullable().optional(),
  basePrice: z.coerce
    .number()
    .finite('Price must be a valid number.')
    .positive('Price must be greater than 0.')
    .max(1000000, 'Price must be at most ₹10,00,000.'),
  description: z
    .string()
    .trim()
    .min(2, 'Description must be at least 2 characters.')
    .max(2000),
  imageUrl: imageUrlSchema.nullable().optional(),
  images: z
    .array(productImageInputSchema)
    .max(8, 'A product can have at most 8 images.')
    .optional(),
  stockStatus: z.enum(['IN_STOCK', 'OUT_OF_STOCK']).optional(),
  isActive: z.boolean().optional(),
});

export const updateAdminProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Product name must be at least 2 characters.')
    .max(128, 'Product name must be at most 128 characters.')
    .optional(),
  material: z.enum(['pvc', 'metal']).optional(),
  finish: z.string().trim().max(64).optional(),
  colorName: z.string().trim().max(64).nullable().optional(),
  color: colorHexSchema.nullable().optional(),
  basePrice: z.coerce
    .number()
    .finite('Price must be a valid number.')
    .positive('Price must be greater than 0.')
    .max(1000000, 'Price must be at most ₹10,00,000.')
    .optional(),
  description: z
    .string()
    .trim()
    .min(2, 'Description must be at least 2 characters.')
    .max(2000)
    .optional(),
  imageUrl: imageUrlSchema.nullable().optional(),
  images: z
    .array(productImageInputSchema)
    .max(8, 'A product can have at most 8 images.')
    .optional(),
  stockStatus: z.enum(['IN_STOCK', 'OUT_OF_STOCK']).optional(),
  isActive: z.boolean().optional(),
});
