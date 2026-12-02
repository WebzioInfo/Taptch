export interface AdminProductRow {
  id: string;
  name: string;
  slug?: string;
  material: 'pvc' | 'metal';
  finish: string | null;
  colorName: string;
  color: string;
  basePrice: number | string;
  description: string;
  imageUrl: string | null;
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
  colorName: string;
  color: string;
  description: string;
  imageUrl: string;
  stockStatus: 'IN_STOCK' | 'OUT_OF_STOCK';
  isActive: boolean;
}
