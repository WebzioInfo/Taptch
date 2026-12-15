export interface ProductMaterialConfig {
  id: string;
  material: 'metal' | 'pvc';
  finishLabel: string;
  frontBaseImage: string;
  backBaseImage: string;
  isLightSurface: boolean;
  defaultTextColor: string;
  edgeHighlightCss: string;
}

const PRODUCT_MATERIAL_MAP: Record<string, ProductMaterialConfig> = {
  'brushed-black-metal': {
    id: 'brushed-black-metal',
    material: 'metal',
    finishLabel: 'Brushed Black Metal',
    frontBaseImage: '/assets/products/brushed-black-metal.webp',
    backBaseImage: '/assets/products/brushed-black-metal.webp',
    isLightSurface: false,
    defaultTextColor: '#F5F5F7',
    edgeHighlightCss: 'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.6)',
  },
  'brushed-silver-metal': {
    id: 'brushed-silver-metal',
    material: 'metal',
    finishLabel: 'Brushed Silver Metal',
    frontBaseImage: '/assets/products/brushed-silver-metal.webp',
    backBaseImage: '/assets/products/brushed-silver-metal.webp',
    isLightSurface: true,
    defaultTextColor: '#14171F',
    edgeHighlightCss: 'inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -1px 0 rgba(0,0,0,0.22)',
  },
  'brushed-gold-metal': {
    id: 'brushed-gold-metal',
    material: 'metal',
    finishLabel: 'Brushed Gold Metal',
    frontBaseImage: '/assets/products/brushed-gold-metal.webp',
    backBaseImage: '/assets/products/brushed-gold-metal.webp',
    isLightSurface: false,
    defaultTextColor: '#1C1608',
    edgeHighlightCss: 'inset 0 1px 0 rgba(255,238,185,0.55), inset 0 -1px 0 rgba(92,68,14,0.45)',
  },
  'rose-gold-metal': {
    id: 'rose-gold-metal',
    material: 'metal',
    finishLabel: 'Rose Gold Metal',
    frontBaseImage: '/assets/products/rose-gold-metal.webp',
    backBaseImage: '/assets/products/rose-gold-metal.webp',
    isLightSurface: false,
    defaultTextColor: '#231413',
    edgeHighlightCss: 'inset 0 1px 0 rgba(255,224,218,0.55), inset 0 -1px 0 rgba(102,52,48,0.4)',
  },
  'matte-black-pvc': {
    id: 'matte-black-pvc',
    material: 'pvc',
    finishLabel: 'Matte Black PVC',
    frontBaseImage: '/assets/products/matte-black-pvc.webp',
    backBaseImage: '/assets/products/matte-black-pvc.webp',
    isLightSurface: false,
    defaultTextColor: '#F5F5F7',
    edgeHighlightCss: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.55)',
  },
  'chalk-white-pvc': {
    id: 'chalk-white-pvc',
    material: 'pvc',
    finishLabel: 'Chalk White PVC',
    frontBaseImage: '/assets/products/chalk-white-pvc.webp',
    backBaseImage: '/assets/products/chalk-white-pvc.webp',
    isLightSurface: true,
    defaultTextColor: '#181A20',
    edgeHighlightCss: 'inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.12)',
  },
};

export function resolveProductMaterial(product?: {
  id?: string;
  slug?: string;
  name?: string;
  material?: string;
  colorName?: string;
  variants?: Array<{ id?: string; name?: string; colorName?: string; finish?: string }>;
} | null): ProductMaterialConfig | null {
  if (!product) return null;

  const haystack = [
    product.slug,
    product.name,
    product.material,
    product.colorName,
    product.variants?.[0]?.name,
    product.variants?.[0]?.colorName,
    product.variants?.[0]?.finish,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const isMetal = haystack.includes('metal');

  if (haystack.includes('rose') && haystack.includes('gold')) {
    return PRODUCT_MATERIAL_MAP['rose-gold-metal'];
  }
  if (haystack.includes('gold')) {
    return PRODUCT_MATERIAL_MAP['brushed-gold-metal'];
  }
  if (haystack.includes('silver')) {
    return PRODUCT_MATERIAL_MAP['brushed-silver-metal'];
  }
  if (haystack.includes('white')) {
    return isMetal ? PRODUCT_MATERIAL_MAP['brushed-silver-metal'] : PRODUCT_MATERIAL_MAP['chalk-white-pvc'];
  }
  if (isMetal) {
    return PRODUCT_MATERIAL_MAP['brushed-black-metal'];
  }
  if (haystack.includes('black') || haystack.includes('pvc')) {
    return PRODUCT_MATERIAL_MAP['matte-black-pvc'];
  }

  return null;
}
