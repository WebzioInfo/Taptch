export interface ProductVariant {
  id?: string;
  name?: string;
  colorName?: string;
  finish?: string;
  price?: number;
  imageUrl?: string;
}

export interface CardProduct {
  inStock?: boolean;
  isActive?: boolean;
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  category?: string | null;
  material?: string | null;
  colorName?: string | null;
  discountPrice?: number | null;
  basePrice?: number | null;
  imageUrl?: string | null;
  variants?: ProductVariant[];
}

export const WALLET_FRAMES = [
  '/assets/taptch/wallet/frame_01.png',
  '/assets/taptch/wallet/frame_02.png',
  '/assets/taptch/wallet/frame_03.png',
  '/assets/taptch/wallet/frame_04.png',
  '/assets/taptch/wallet/frame_05.png',
  '/assets/taptch/wallet/frame_06.png',
  '/assets/taptch/wallet/frame_07.png',
  '/assets/taptch/wallet/frame_08.png',
  '/assets/taptch/wallet/frame_09.png',
] as const;

export function getCardMaterial(p: CardProduct): 'PVC' | 'Metal' {
  const raw = `${p.material || ''} ${p.category || ''} ${p.name || ''}`.toLowerCase();
  return raw.includes('metal') || raw.includes('steel') ? 'Metal' : 'PVC';
}

export function getCardFinish(p: CardProduct): string {
  if (p.colorName) return p.colorName;
  if (p.variants?.[0]?.colorName) return p.variants[0].colorName;
  if (p.variants?.[0]?.finish) return p.variants[0].finish;
  const n = p.name.toLowerCase();
  if (n.includes('rose')) return 'Rose Gold';
  if (n.includes('gold')) return 'Gold';
  if (n.includes('silver')) return 'Silver';
  if (n.includes('white') || n.includes('chalk')) return 'White';
  return 'Black';
}

export function getCardPrice(p: CardProduct): number {
  const variantPrice = p.variants?.[0]?.price;
  const raw = variantPrice ?? p.discountPrice ?? p.basePrice ?? 0;
  return Number.isFinite(Number(raw)) ? Number(raw) : 0;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getSlotFinishClass(material: 'PVC' | 'Metal', finish: string): string {
  const f = finish.toLowerCase();
  if (material === 'PVC') {
    return f.includes('white') ? 'finish-pvc-white' : 'finish-pvc-black';
  }
  if (f.includes('silver')) return 'finish-metal-silver';
  if (f.includes('rose')) return 'finish-metal-rose';
  if (f.includes('gold')) return 'finish-metal-gold';
  return 'finish-metal-black';
}

export function getSlotMaterialLabel(material: 'PVC' | 'Metal', finish: string): string {
  const f = finish.toLowerCase();
  if (material === 'PVC') {
    return f.includes('white') ? 'CHALK PVC' : 'MATTE PVC';
  }
  return 'BRUSHED METAL';
}

export function isLightSlotFinish(material: 'PVC' | 'Metal', finish: string): boolean {
  const f = finish.toLowerCase();
  if (material === 'PVC') return f.includes('white');
  return f.includes('silver') || f.includes('gold') || f.includes('rose');
}

export function getSwatchBgStyle(material: 'PVC' | 'Metal', finish: string): string {
  const f = finish.toLowerCase();
  if (material === 'PVC') {
    return f.includes('white')
      ? 'linear-gradient(135deg, #FFFFFF 0%, #E5E8EE 100%)'
      : 'linear-gradient(135deg, #272B33 0%, #0E1014 100%)';
  }
  if (f.includes('silver')) return 'linear-gradient(135deg, #E6E9EE 0%, #AEB6C2 100%)';
  if (f.includes('rose')) return 'linear-gradient(135deg, #E7C6BA 0%, #B88473 100%)';
  if (f.includes('gold')) return 'linear-gradient(135deg, #E3CFA2 0%, #B09459 100%)';
  return 'linear-gradient(135deg, #2B313B 0%, #0D1015 100%)';
}
