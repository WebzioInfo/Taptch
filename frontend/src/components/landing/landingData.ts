import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../../services/api';

export interface LandingProductVariant {
  id: string;
  name: string;
  color: string;
  finish: string;
  price: number;
  imageUrl?: string;
}

export interface LandingProduct {
  id: string;
  name: string;
  slug: string;
  material: 'pvc' | 'metal' | string;
  colorName: string;
  price: number;
  description: string;
  imageUrl: string;
  variants: LandingProductVariant[];
}

export const LANDING_FALLBACK_PRODUCTS: LandingProduct[] = [
  {
    id: 'prod_pvc_black',
    name: 'PVC NFC Card — Black',
    slug: 'pvc-nfc-card-black',
    material: 'pvc',
    colorName: 'Black',
    price: 1499,
    description: 'Lightweight everyday matte black PVC card engineered for instant contactless sharing.',
    imageUrl: '/products/pvc-black.svg',
    variants: [
      { id: 'var_pvc_black', name: 'Black', color: '#000000', finish: 'solid-matte', price: 1499, imageUrl: '/products/pvc-black.svg' },
    ],
  },
  {
    id: 'prod_pvc_white',
    name: 'PVC NFC Card — White',
    slug: 'pvc-nfc-card-white',
    material: 'pvc',
    colorName: 'White',
    price: 1499,
    description: 'Crisp matte white PVC card with high-contrast presence for modern professionals.',
    imageUrl: '/products/pvc-white.svg',
    variants: [
      { id: 'var_pvc_white', name: 'White', color: '#FFFFFF', finish: 'solid-matte', price: 1499, imageUrl: '/products/pvc-white.svg' },
    ],
  },
  {
    id: 'prod_metal_black',
    name: 'Metal NFC Card — Black',
    slug: 'metal-nfc-card-black',
    material: 'metal',
    colorName: 'Black',
    price: 2499,
    description: 'Anodized matte black metal construction with substantial weight and precision finish.',
    imageUrl: '/products/metal-black.svg',
    variants: [
      { id: 'var_metal_black', name: 'Black', color: '#000000', finish: 'anodized-matte', price: 2499, imageUrl: '/products/metal-black.svg' },
    ],
  },
  {
    id: 'prod_metal_silver',
    name: 'Metal NFC Card — Silver',
    slug: 'metal-nfc-card-silver',
    material: 'metal',
    colorName: 'Silver',
    price: 2499,
    description: 'Brushed silver metal card crafted for tactile permanence and executive introductions.',
    imageUrl: '/products/metal-silver.svg',
    variants: [
      { id: 'var_metal_silver', name: 'Silver', color: '#C0C0C0', finish: 'solid-silver', price: 2499, imageUrl: '/products/metal-silver.svg' },
    ],
  },
  {
    id: 'prod_metal_gold',
    name: 'Metal NFC Card — Gold',
    slug: 'metal-nfc-card-gold',
    material: 'metal',
    colorName: 'Gold',
    price: 2499,
    description: 'Refined brushed gold metal finish designed to make every handshake unforgettable.',
    imageUrl: '/products/metal-gold.svg',
    variants: [
      { id: 'var_metal_gold', name: 'Gold', color: '#D4AF37', finish: 'solid-gold', price: 2499, imageUrl: '/products/metal-gold.svg' },
    ],
  },
  {
    id: 'prod_metal_rose_gold',
    name: 'Metal NFC Card — Rose Gold',
    slug: 'metal-nfc-card-rose-gold',
    material: 'metal',
    colorName: 'Rose Gold',
    price: 2499,
    description: 'Warm metallic rose gold finish pairing understated elegance with instant NFC sharing.',
    imageUrl: '/products/metal-rose-gold.svg',
    variants: [
      { id: 'var_metal_rose_gold', name: 'Rose Gold', color: '#B76E79', finish: 'solid-rose-gold', price: 2499, imageUrl: '/products/metal-rose-gold.svg' },
    ],
  },
];

export function useLandingProducts() {
  const query = useQuery<LandingProduct[]>({
    queryKey: ['public', 'products'],
    queryFn: () => ApiClient.get<LandingProduct[]>('/api/v1/products'),
    staleTime: 60_000,
    retry: 1,
  });

  const products =
    Array.isArray(query.data) && query.data.length > 0
      ? query.data.map((p) => {
          const fallback = LANDING_FALLBACK_PRODUCTS.find((f) => f.id === p.id);
          return {
            ...p,
            imageUrl: p.imageUrl || fallback?.imageUrl || '/products/metal-black.svg',
            colorName: p.colorName || fallback?.colorName || 'Classic',
            description: p.description || fallback?.description || '',
          };
        })
      : LANDING_FALLBACK_PRODUCTS;

  return {
    products,
    pvcProducts: products.filter((p) => p.material?.toLowerCase() === 'pvc'),
    metalProducts: products.filter((p) => p.material?.toLowerCase() === 'metal'),
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  return reduced;
}

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
