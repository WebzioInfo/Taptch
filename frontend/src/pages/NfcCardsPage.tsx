import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { savePendingPurchaseIntent } from '../hooks/usePurchaseJourney';
import { useSession } from '../lib/auth/client';
import { brandConfig } from '../config/brand';
import { Ripple } from '../components/landing/Ripple';
import { SlidingTabBar } from '../components/landing/MobileCarouselPrimitives';
import { usePrefersReducedMotion } from '../components/landing/landingData';
import {
  ChevronDown,
  Plus,
  Search,
  Sparkles,
  Wifi,
  X,
} from 'lucide-react';

interface CardProductVariant {
  id: string;
  name: string;
  color: string;
  finish: string;
  price: number;
  imageUrl?: string;
}

interface CardProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  category?: string;
  material?: 'pvc' | 'metal' | string;
  colorName?: string;
  color?: string;
  imageUrl?: string;
  basePrice: number;
  discountPrice?: number | null;
  isActive?: boolean;
  variants?: CardProductVariant[];
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

const FALLBACK_PRODUCTS: CardProduct[] = [
  {
    id: 'prod_pvc_black',
    name: 'PVC NFC Card — Black',
    slug: 'pvc-nfc-card-black',
    category: 'PVC NFC Cards',
    material: 'pvc',
    colorName: 'Black',
    color: '#000000',
    imageUrl: '/products/pvc-black.svg',
    description:
      'Pure solid black ISO CR80 PVC contactless smart card with NXP NTAG213 chip and crisp white/gold custom typography.',
    basePrice: 1499,
    isActive: true,
    variants: [
      { id: 'var_pvc_black', name: 'Black', color: '#000000', finish: 'solid-matte', price: 1499, imageUrl: '/products/pvc-black.svg' },
    ],
  },
  {
    id: 'prod_pvc_white',
    name: 'PVC NFC Card — White',
    slug: 'pvc-nfc-card-white',
    category: 'PVC NFC Cards',
    material: 'pvc',
    colorName: 'White',
    color: '#FFFFFF',
    imageUrl: '/products/pvc-white.svg',
    description:
      'Pure solid white ISO CR80 PVC contactless smart card with NXP NTAG213 chip and high-contrast dark typography.',
    basePrice: 1499,
    isActive: true,
    variants: [
      { id: 'var_pvc_white', name: 'White', color: '#FFFFFF', finish: 'solid-matte', price: 1499, imageUrl: '/products/pvc-white.svg' },
    ],
  },
  {
    id: 'prod_metal_black',
    name: 'Metal NFC Card — Black',
    slug: 'metal-nfc-card-black',
    category: 'Metal NFC Cards',
    material: 'metal',
    colorName: 'Black',
    color: '#000000',
    imageUrl: '/products/metal-black.svg',
    description:
      'Precision-crafted solid black metal contactless smart card with anti-metal shielding, NTAG213 chip, and white/gold typography.',
    basePrice: 2499,
    isActive: true,
    variants: [
      { id: 'var_metal_black', name: 'Black', color: '#000000', finish: 'anodized-matte', price: 2499, imageUrl: '/products/metal-black.svg' },
    ],
  },
  {
    id: 'prod_metal_silver',
    name: 'Metal NFC Card — Silver',
    slug: 'metal-nfc-card-silver',
    category: 'Metal NFC Cards',
    material: 'metal',
    colorName: 'Silver',
    color: '#C0C0C0',
    imageUrl: '/products/metal-silver.svg',
    description:
      'Precision-crafted solid silver metal contactless smart card with anti-metal shielding, NTAG213 chip, and dark silver typography.',
    basePrice: 2499,
    isActive: true,
    variants: [
      { id: 'var_metal_silver', name: 'Silver', color: '#C0C0C0', finish: 'solid-silver', price: 2499, imageUrl: '/products/metal-silver.svg' },
    ],
  },
  {
    id: 'prod_metal_gold',
    name: 'Metal NFC Card — Gold',
    slug: 'metal-nfc-card-gold',
    category: 'Metal NFC Cards',
    material: 'metal',
    colorName: 'Gold',
    color: '#D4AF37',
    imageUrl: '/products/metal-gold.svg',
    description:
      'Precision-crafted solid gold metal contactless smart card with anti-metal shielding, NTAG213 chip, and deep gold/black typography.',
    basePrice: 2499,
    isActive: true,
    variants: [
      { id: 'var_metal_gold', name: 'Gold', color: '#D4AF37', finish: 'solid-gold', price: 2499, imageUrl: '/products/metal-gold.svg' },
    ],
  },
  {
    id: 'prod_metal_rose_gold',
    name: 'Metal NFC Card — Rose Gold',
    slug: 'metal-nfc-card-rose-gold',
    category: 'Metal NFC Cards',
    material: 'metal',
    colorName: 'Rose Gold',
    color: '#B76E79',
    imageUrl: '/products/metal-rose-gold.svg',
    description:
      'Precision-crafted solid rose gold metal contactless smart card with anti-metal shielding, NTAG213 chip, and crisp white/dark typography.',
    basePrice: 2499,
    isActive: true,
    variants: [
      { id: 'var_metal_rose_gold', name: 'Rose Gold', color: '#B76E79', finish: 'solid-rose-gold', price: 2499, imageUrl: '/products/metal-rose-gold.svg' },
    ],
  },
];

function resolveProductCategory(product: CardProduct): string {
  if (product.category && product.category.trim()) return product.category.trim();
  const mat = (product.material || '').toLowerCase();
  if (mat === 'metal' || product.slug?.includes('metal')) return 'Metal NFC Cards';
  return 'PVC NFC Cards';
}

function getEffectivePrice(product: CardProduct): number {
  const fallbackMatch = FALLBACK_PRODUCTS.find((f) => f.id === product.id);
  const defaultVariant = product.variants?.[0] || fallbackMatch?.variants?.[0];
  return product.discountPrice ?? product.basePrice ?? defaultVariant?.price ?? 1499;
}

export function NfcCardsPage() {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const reducedMotion = usePrefersReducedMotion();
  const isAdmin =
    session?.user?.systemRole === 'admin' || session?.user?.systemRole === 'superadmin';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Cards');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [sortOpen, setSortOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const sortRef = useRef<HTMLDivElement | null>(null);

  const { data: productsData, isLoading } = useQuery<CardProduct[]>({
    queryKey: ['public', 'products'],
    queryFn: () => ApiClient.get<CardProduct[]>('/api/v1/products'),
  });

  const products = productsData && productsData.length > 0 ? productsData : FALLBACK_PRODUCTS;

  const { data: defaultTemplates = [] } = useQuery<any[]>({
    queryKey: ['public', 'card-templates', 'prod_pvc_black'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/products/prod_pvc_black/templates'),
  });

  const categories = useMemo(() => {
    const found = new Set<string>();
    for (const p of products) {
      found.add(resolveProductCategory(p));
    }
    return ['All Cards', ...Array.from(found)];
  }, [products]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { 'All Cards': products.length };
    for (const p of products) {
      const cat = resolveProductCategory(p);
      map[cat] = (map[cat] || 0) + 1;
    }
    return map;
  }, [products]);

  const minPrices = useMemo(() => {
    const pvcPrices = products
      .filter((p) => resolveProductCategory(p).toLowerCase().includes('pvc'))
      .map(getEffectivePrice);
    const metalPrices = products
      .filter((p) => resolveProductCategory(p).toLowerCase().includes('metal'))
      .map(getEffectivePrice);
    return {
      pvc: pvcPrices.length > 0 ? Math.min(...pvcPrices) : 1499,
      metal: metalPrices.length > 0 ? Math.min(...metalPrices) : 2499,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const cat = resolveProductCategory(p);
      if (selectedCategory !== 'All Cards' && cat !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        (p.colorName || '').toLowerCase().includes(q) ||
        (p.material || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    }
    if (sortBy === 'name-asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [products, searchQuery, selectedCategory, sortBy]);

  const handleDesignCard = (product: CardProduct) => {
    if (product.isActive === false) return;
    const variants =
      product.variants && product.variants.length > 0
        ? product.variants
        : FALLBACK_PRODUCTS.find((f) => f.id === product.id)?.variants || [];
    const variantId = variants[0]?.id || '';
    const templateId = defaultTemplates[0]?.id || 'tpl_executive_obsidian';

    savePendingPurchaseIntent({
      selectedProductId: product.id,
      selectedVariantId: variantId || null,
      selectedCardTemplateId: templateId,
      quantity: 1,
      source: 'nfc_cards_catalog',
    });

    const qs = variantId ? `?variantId=${encodeURIComponent(variantId)}` : '';
    navigate(`/studio/${encodeURIComponent(product.id)}${qs}`);
  };

  const sortLabels: Record<SortOption, string> = {
    featured: 'Sort: Featured',
    'price-asc': 'Price: Low to High',
    'price-desc': 'Price: High to Low',
    'name-asc': 'Name: A to Z',
  };

  const tabItems = categories.map((cat) => ({
    id: cat,
    label:
      cat === 'All Cards'
        ? `All cards (${categoryCounts[cat] || 0})`
        : `${cat} (${categoryCounts[cat] || 0})`,
  }));
  const activeTabIndex = Math.max(0, categories.indexOf(selectedCategory));
  const shortLower = (brandConfig.shortName || 'taptch').toLowerCase();
  const studioProductId = filteredProducts[0]?.id || products[0]?.id || 'prod_pvc_black';

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType === 'touch') return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const dy = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    el.style.transform = `perspective(800px) rotateY(${dx * 6}deg) rotateX(${-dy * 6}deg) translateY(-8px)`;
  };

  const handleCardPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.transform = '';
  };

  return (
        <div className="flex flex-col w-full">
          {/* 1. EDITORIAL PAGE HEADER */}
          <section className="relative w-full max-w-[1440px] mx-auto px-6 lg:px-20 pt-10 pb-14 md:pb-24 overflow-x-clip">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 z-10">
                <p className="text-[#5f5e61] text-sm tracking-wide mb-5 font-normal">
                  (NFC Card Catalogue) &middot;{' '}
                  <span className="text-[#000000] font-medium">
                    {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
                  </span>
                </p>

                <h1 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[0.95] tracking-[-0.04em] text-[#000000] mb-6 font-normal">
                  Pick the card{' '}
                  <span className="font-editorial-accent italic font-normal tracking-[-0.02em]">
                    they&apos;ll remember.
                  </span>
                </h1>

                <p className="text-[#5f5e61] text-base lg:text-[20px] lg:leading-[32px] max-w-[480px]">
                  Matte PVC or solid metal. Choose a finish, check the details, then make it yours in the Design Studio.
                </p>
              </div>

              {/* Right Column: Tactile Hero Card + Concentric SVG Ripple Arcs */}
              <div className="lg:col-span-5 relative flex items-center justify-center lg:justify-end min-h-[260px] sm:min-h-[320px]">
                <svg
                  aria-hidden="true"
                  className="absolute -right-12 top-1/2 -translate-y-1/2 w-[420px] h-[420px] sm:w-[520px] sm:h-[520px] pointer-events-none opacity-40"
                  fill="none"
                  viewBox="0 0 500 500"
                >
                  <circle cx="300" cy="250" r="90" stroke="#0C0C0D" strokeDasharray="4 6" strokeOpacity="0.1" strokeWidth="1" />
                  <circle cx="300" cy="250" r="160" stroke="#0C0C0D" strokeOpacity="0.07" strokeWidth="1.2" />
                  <circle cx="300" cy="250" r="230" stroke="#0C0C0D" strokeDasharray="8 8" strokeOpacity="0.05" strokeWidth="1" />
                </svg>

                <div
                  onPointerMove={handleCardPointerMove}
                  onPointerLeave={handleCardPointerLeave}
                  className="relative w-[290px] sm:w-[360px] aspect-[1.586/1] rounded-[20px] bg-[#121214] text-[#F3F4F5] p-6 shadow-[0_32px_64px_-16px_rgba(12,12,13,0.35)] -rotate-[8deg] transition-transform duration-500 select-none overflow-hidden"
                >
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.6) 100%)',
                    }}
                  />
                  <div className="h-full flex flex-col justify-between relative z-10">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] tracking-[0.2em] font-medium opacity-60 uppercase">
                        {shortLower}.
                      </span>
                      <Wifi className="w-4 h-4 rotate-90 opacity-70" strokeWidth={1.5} />
                    </div>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-[13px] tracking-widest font-medium text-[#F3F4F5]/90">
                          NFC SMART CARD
                        </p>
                        <span className="text-[9px] tracking-wider uppercase text-[#F3F4F5]/45 font-mono">
                          PVC &middot; METAL
                        </span>
                      </div>
                      <div className="w-8 h-6 rounded-[4px] bg-white/10" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. STICKY TOOLBAR (No borders, sliding underline tabs + underline search + borderless sort) */}
            <div className="sticky top-[72px] z-40 w-full bg-[#f3f4f5]/90 backdrop-blur-md">
              <div className="max-w-[1440px] mx-auto px-6 lg:px-20 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
                {/* Filter Tabs with Mobile Right-Edge Fade */}
                <div className="relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="md:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-10 z-10 bg-gradient-to-l from-[#f3f4f5] to-transparent"
                  />
                  <SlidingTabBar
                    tabs={tabItems}
                    activeIndex={activeTabIndex}
                    onSelect={(idx) => setSelectedCategory(categories[idx] || 'All Cards')}
                    ariaLabel="Product categories"
                  />
                </div>

                {/* Underline Search + Borderless Sort + Admin Add */}
                <div className="flex items-center gap-6 justify-between md:justify-end">
                  <div className="relative flex items-center flex-1 md:flex-none">
                    <Search className="w-4 h-4 text-[#5f5e61] absolute left-0 pointer-events-none" strokeWidth={1.5} />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search cards..."
                      aria-label="Search NFC cards"
                      className="pl-6 pr-6 py-1 bg-transparent text-[#000000] placeholder:text-[#5f5e61]/60 text-sm border-0 border-b border-[#000000]/20 focus:border-[#000000] outline-none transition-colors w-full md:w-52"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-0 text-[#5f5e61] hover:text-[#000000] p-0.5"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>

                  {/* Borderless Sort Dropdown */}
                  <div className="relative" ref={sortRef}>
                    <button
                      type="button"
                      onClick={() => setSortOpen((o) => !o)}
                      aria-expanded={sortOpen}
                      aria-label="Sort products"
                      className="flex items-center gap-1.5 text-sm text-[#000000] hover:text-[#5f5e61] transition-colors whitespace-nowrap"
                    >
                      <span>{sortLabels[sortBy]}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${sortOpen ? 'rotate-180' : ''}`}
                        strokeWidth={1.5}
                      />
                    </button>
                    {sortOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-3 w-48 bg-[#FFFFFF] rounded-2xl shadow-[0_16px_36px_-8px_rgba(12,12,13,0.14)] py-2 z-50"
                      >
                        {(['featured', 'price-asc', 'price-desc', 'name-asc'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setSortBy(opt);
                              setSortOpen(false);
                            }}
                            className={`w-full text-left px-5 py-2.5 text-xs transition-colors hover:bg-[#f3f4f5] ${sortBy === opt ? 'text-[#000000] font-medium' : 'text-[#5f5e61]'
                              }`}
                          >
                            {sortLabels[opt]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0C0C0D] text-[#F3F4F5] text-xs font-medium hover:scale-[0.98] transition-transform"
                    >
                      <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Add New Product</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* 3. STAGGERED PRODUCT GALLERY */}
            <section
              aria-label="NFC Card Products"
              className="w-full max-w-[1440px] mx-auto px-6 lg:px-20 py-14 md:py-20"
            >
              {isLoading && products.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-16 gap-y-24">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className={`space-y-4 ${i === 1 ? 'lg:translate-y-14' : ''}`}>
                      <div className="w-full aspect-[1.586/1] rounded-[18px] bg-[#e1e3e4] animate-pulse" />
                      <div className="h-3 w-24 rounded bg-[#e1e3e4] animate-pulse" />
                      <div className="h-6 w-48 rounded bg-[#e1e3e4] animate-pulse" />
                      <div className="h-4 w-full rounded bg-[#e1e3e4] animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <Search className="w-10 h-10 text-[#5f5e61]/40 mb-4" strokeWidth={1.5} />
                  <h2 className="text-2xl font-medium text-[#000000] mb-2">No cards match that.</h2>
                  <p className="text-[#5f5e61] text-base mb-6 max-w-sm">
                    We couldn&apos;t find any NFC card matching your query or filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All Cards');
                      setSortBy('featured');
                    }}
                    className="bg-[#0C0C0D] text-[#F3F4F5] px-8 py-3 rounded-full text-sm font-medium hover:scale-[0.98] transition-transform"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div
                  key={`${selectedCategory}-${sortBy}-${searchQuery}`}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-16 gap-y-24 items-start"
                >
                  {filteredProducts.map((product, idx) => {
                    const fallbackMatch = FALLBACK_PRODUCTS.find((f) => f.id === product.id);
                    const defaultVariant = product.variants?.[0] || fallbackMatch?.variants?.[0];
                    const displayPrice = getEffectivePrice(product);
                    const productImage = product.imageUrl || defaultVariant?.imageUrl || '';
                    const colorHex = product.color || defaultVariant?.color || '#0C0C0D';
                    const colorLabel = product.colorName || defaultVariant?.name || 'Black';
                    const categoryLabel = resolveProductCategory(product);
                    const materialLabel = (
                      product.material || (product.slug?.includes('metal') ? 'metal' : 'pvc')
                    ).toUpperCase();
                    const isAvailable = product.isActive !== false;
                    const tiltClass = idx % 2 === 0 ? '-rotate-[3deg]' : 'rotate-[3deg]';
                    const staggerColClass = idx % 3 === 1 ? 'lg:translate-y-14' : '';
                    const hasImg = Boolean(productImage) && !failedImages[product.id];

                    return (
                      <article
                        key={product.id}
                        style={{ animationDelay: `${Math.min(idx, 6) * 80}ms` }}
                        className={`lp-filter-item flex flex-col group ${staggerColClass} ${!isAvailable ? 'opacity-55' : ''
                          }`}
                      >
                        <Link
                          to={`/nfc-cards/${encodeURIComponent(product.slug || product.id)}`}
                          className="relative w-full aspect-[1.586/1] mb-8 block select-none"
                        >
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center pointer-events-none"
                          >
                            <div className="w-48 h-48 rounded-full border border-black/[0.04] scale-95 group-hover:scale-125 transition-transform duration-700 ease-out" />
                            <div className="w-72 h-72 rounded-full border border-black/[0.03] scale-90 group-hover:scale-110 transition-transform duration-700 ease-out" />
                          </div>

                          <div
                            onPointerMove={handleCardPointerMove}
                            onPointerLeave={handleCardPointerLeave}
                            className={`relative w-full h-full rounded-[18px] overflow-hidden shadow-[0_24px_48px_-12px_rgba(12,12,13,0.22)] ${tiltClass} group-hover:rotate-0 group-hover:-translate-y-2 transition-all duration-500`}
                          >
                            {hasImg ? (
                              <img
                                src={productImage}
                                alt={product.name}
                                loading="lazy"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-[#121214] text-[#F3F4F5] p-6 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] tracking-[0.18em] uppercase opacity-60">
                                    {materialLabel} NFC CARD
                                  </span>
                                  <Wifi className="w-4 h-4 rotate-90 opacity-70" strokeWidth={1.5} />
                                </div>
                                <div className="flex items-end justify-between">
                                  <span className="text-xs font-medium tracking-widest uppercase">
                                    {colorLabel}
                                  </span>
                                  <span className="font-editorial-accent italic text-sm">
                                    {shortLower}.
                                  </span>
                                </div>
                              </div>
                            )}
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                              style={{
                                background:
                                  'linear-gradient(125deg, transparent 20%, rgba(255,255,255,0.18) 45%, transparent 70%)',
                              }}
                            />
                          </div>
                        </Link>

                        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#5f5e61] font-medium mb-2">
                          <span>{categoryLabel}</span>
                          <span className="flex items-center gap-1.5 text-[#5f5e61] normal-case tracking-normal">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${isAvailable ? 'bg-[#10B981]' : 'bg-[#77777b]'
                                }`}
                            />
                            {isAvailable ? 'In stock' : 'Out of stock'}
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between gap-4 mb-2">
                          <Link
                            to={`/nfc-cards/${encodeURIComponent(product.slug || product.id)}`}
                            className="text-[22px] font-semibold tracking-[-0.02em] text-[#000000] leading-tight hover:text-[#5f5e61] transition-colors"
                          >
                            {product.name}
                          </Link>
                          <span className="text-[18px] font-medium text-[#000000] tabular-nums shrink-0">
                            &#8377;{displayPrice.toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 mb-3">
                          <span
                            className="w-3 h-3 rounded-full ring-1 ring-black/10 shrink-0"
                            style={{ backgroundColor: colorHex }}
                          />
                          <span className="text-xs text-[#5f5e61]">
                            {materialLabel} &middot; {colorLabel}
                          </span>
                        </div>

                        <p className="text-sm text-[#5f5e61] leading-relaxed mb-6 line-clamp-3">
                          {product.description}
                        </p>

                        <div className="flex items-center gap-5 pt-1 mt-auto">
                          <button
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => handleDesignCard(product)}
                            className="inline-flex items-center gap-2 bg-[#0C0C0D] text-[#F3F4F5] text-xs font-medium px-6 py-3 rounded-full hover:scale-[0.98] transition-transform active:scale-95 shadow-sm disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                          >
                            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Customize</span>
                          </button>
                          <Link
                            to={`/nfc-cards/${encodeURIComponent(product.slug || product.id)}`}
                            className="text-xs text-[#000000] font-medium hover:text-[#5f5e61] transition-colors py-1 group/link inline-flex items-center gap-1"
                          >
                            <span>View Details</span>
                            <span className="font-editorial-accent italic text-sm group-hover/link:translate-x-1 transition-transform">
                              &rarr;
                            </span>
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 4. LOWER SECTION A: "PVC or metal? Quick answer." */}
            <section className="w-full max-w-[1440px] mx-auto px-6 lg:px-20 pt-16 pb-24 lg:pt-20 lg:pb-28">
              <div className="max-w-[720px] mb-12 lg:mb-16">
                <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[0.95] tracking-[-0.04em] text-[#000000] font-normal">
                  PVC or metal?{' '}
                  <span className="font-editorial-accent italic font-normal tracking-[-0.02em]">
                    Quick answer.
                  </span>
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-24 mb-12">
                <div className="flex flex-col">
                  <span className="text-xs uppercase tracking-[0.16em] text-[#5f5e61] font-medium mb-3">
                    01 &middot; Everyday Carry
                  </span>
                  <h3 className="text-2xl lg:text-[32px] lg:leading-[40px] font-medium text-[#000000] tracking-tight mb-4">
                    PVC &mdash; from &#8377;{minPrices.pvc.toLocaleString('en-IN')}
                  </h3>
                  <p className="text-[#5f5e61] text-base lg:text-[20px] lg:leading-[32px] mb-6">
                    ISO CR80 contactless smart card with an NTAG213 chip. Solid matte black or white finish—lightweight, flexible, and ready for daily networking.
                  </p>
                  <div className="flex flex-wrap items-center gap-5 text-sm text-[#000000]/80 font-mono">
                    <span>&bull; Featherlight PVC</span>
                    <span>&bull; Matte finish</span>
                    <span>&bull; Tap or QR</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs uppercase tracking-[0.16em] text-[#5f5e61] font-medium mb-3">
                    02 &middot; Heavyweight Craft
                  </span>
                  <h3 className="text-2xl lg:text-[32px] lg:leading-[40px] font-medium text-[#000000] tracking-tight mb-4">
                    Metal &mdash; from &#8377;{minPrices.metal.toLocaleString('en-IN')}
                  </h3>
                  <p className="text-[#5f5e61] text-base lg:text-[20px] lg:leading-[32px] mb-6">
                    Solid metal construction with anti-metal ferrite shielding and NTAG213 core. Available in Black, Silver, Gold, and Rose Gold.
                  </p>
                  <div className="flex flex-wrap items-center gap-5 text-sm text-[#000000]/80 font-mono">
                    <span>&bull; Solid metal feel</span>
                    <span>&bull; Ferrite shielding</span>
                    <span>&bull; 4 metallic finishes</span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to={`/studio/${encodeURIComponent(studioProductId)}`}
                  className="inline-flex items-center gap-2 text-[#000000] font-medium text-base lg:text-[20px] hover:text-[#5f5e61] transition-colors group"
                >
                  <span>Compare in the Design Studio</span>
                  <span className="font-editorial-accent italic text-2xl group-hover:translate-x-1.5 transition-transform">
                    &rarr;
                  </span>
                </Link>
              </div>
            </section>

            {/* 5. LOWER SECTION B: Black Closing Section with Ripple Waves */}
            <section
              data-dark-section="true"
              className="relative w-full bg-[#0C0C0D] text-[#F3F4F5] py-20 lg:py-28 overflow-hidden"
            >
              <Ripple
                tone="dark"
                delays={['0.4s', '1.4s', '2.4s']}
                className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 w-[820px] h-[820px] opacity-15"
              />

              <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-20 text-center flex flex-col items-center">
                <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[0.95] tracking-[-0.04em] text-[#F3F4F5] max-w-3xl mb-6 font-normal">
                  Your card, your finish, your{' '}
                  <span className="font-editorial-accent italic font-normal text-[#F3F4F5] tracking-[-0.02em]">
                    first tap.
                  </span>
                </h2>

                <p className="text-[#9a9ea5] text-base lg:text-[20px] lg:leading-[32px] max-w-lg mb-10">
                  Pick a finish above, then make it yours. Add links, custom handles, or company identity in seconds.
                </p>

                <div className="mb-16 lg:mb-20">
                  <Link
                    to={`/studio/${encodeURIComponent(studioProductId)}`}
                    className="inline-flex items-center gap-3 bg-[#F3F4F5] text-[#0C0C0D] text-sm font-medium px-9 py-4 rounded-full hover:scale-[0.98] transition-transform active:scale-95 shadow-md"
                  >
                    <span>Open the Design Studio</span>
                    <span className="font-editorial-accent italic text-lg leading-none">&rarr;</span>
                  </Link>
                </div>

                <div className="relative w-full select-none pt-4 flex items-center justify-center">
                  <div className="font-display-hero text-[14vw] lg:text-[12vw] tracking-[-0.05em] leading-none font-normal text-[#F3F4F5]/90 lowercase relative">
                    {shortLower}
                    <span className="relative inline-block text-[#F3F4F5]">
                      .
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-[#F3F4F5]/40 ripple-wave-active pointer-events-none"
                        style={{ animationDelay: '0s' }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-[#F3F4F5]/20 ripple-wave-active pointer-events-none"
                        style={{ animationDelay: '1.8s' }}
                      />
                    </span>
                  </div>
                </div>
              </div>
            </section>
    </div>
  );
}
