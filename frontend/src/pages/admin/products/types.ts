export interface ProductImageItem {
  id?: string;
  url: string;
  storageKey?: string | null;
  position?: number;
  isPrimary?: boolean;
}

export interface AdminProductRow {
  id: string;
  name: string;
  slug?: string;
  material: 'pvc' | 'metal';
  finish: string | null;
  colorName?: string | null;
  color?: string | null;
  basePrice: number | string;
  description: string;
  imageUrl: string | null;
  images?: ProductImageItem[];
  stockStatus: 'IN_STOCK' | 'OUT_OF_STOCK';
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductFormValues {
  name: string;
  material: 'pvc' | 'metal';
  basePrice: string;
  finish: string;
  description: string;
  images: ProductImageItem[];
  stockStatus: 'IN_STOCK' | 'OUT_OF_STOCK';
  isActive: boolean;
}
