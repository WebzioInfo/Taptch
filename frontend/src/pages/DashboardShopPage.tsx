import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import { ApiClient } from '../services/api';
import { savePendingPurchaseIntent } from '../hooks/usePurchaseJourney';
import { useSession } from '../lib/auth/client';
import { brandConfig } from '../config/brand';
import { formatInr, SkeletonLines, StatusDot } from '../components/user/UserPrimitives';

interface ShopVariant {
  id: string;
  name: string;
  color: string;
  finish: string;
  price: number;
  imageUrl?: string;
}

interface ShopProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  category?: string;
  material?: string;
  colorName?: string;
  color?: string;
  imageUrl?: string;
  images?: Array<{ id?: string; url: string; position?: number }>;
  basePrice: number;
  discountPrice?: number | null;
  isActive?: boolean;
  variants?: ShopVariant[];
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';
type CategoryFilter = 'all' | 'pvc' | 'metal';

function resolveMaterial(p: ShopProduct): 'pvc' | 'metal' {
  const mat = (p.material || '').toLowerCase();
  const cat = (p.category || '').toLowerCase();
  const slug = (p.slug || p.name || '').toLowerCase();
  if (mat.includes('metal') || cat.includes('metal') || slug.includes('metal')) {
    return 'metal';
  }
  return 'pvc';
}

function getCardVisual(p: ShopProduct) {
  const mat = resolveMaterial(p);
  const nameLower = `${p.name} ${p.colorName || ''}`.toLowerCase();
  const isWhite = nameLower.includes('white');
  const isSilver = nameLower.includes('silver');
  const isGold = nameLower.includes('gold') && !nameLower.includes('rose');
  const isRose = nameLower.includes('rose');

  if (isWhite) {
    return {
      bg: 'bg-gradient-to-br from-[#ffffff] to-[#E5E7EB] text-[#202C3F] border border-[#DCE2EA]',
      tag: 'CERAMIC FINISH',
    };
  }
  if (isSilver) {
    return {
      bg: 'bg-gradient-to-br from-[#e7e8e9] to-[#c8c6c7] text-[#202C3F]',
      tag: 'ANODIZED STEEL',
    };
  }
  if (isGold) {
    return {
      bg: 'bg-gradient-to-br from-[#d6b66f] to-[#b5934d] text-[#202C3F]',
      tag: 'BRUSHED GOLD',
    };
  }
  if (isRose) {
    return {
      bg: 'bg-gradient-to-br from-[#d3a194] to-[#b27e71] text-[#202C3F]',
      tag: 'COPPER BRONZE',
    };
  }
  return {
    bg: 'bg-gradient-to-br from-[#202C3F] to-[#202C3F] text-[#ffffff]',
    tag: mat === 'metal' ? 'LASER ENGRAVED' : 'PVC MATTE EDITION',
  };
}

export function DashboardShopPage() {
  const navigate = useNavigate();
  const { data: session } = useSession();

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const {
    data: rawProducts,
    isLoading,
    isError,
    refetch,
  } = useQuery<ShopProduct[]>({
    queryKey: ['products', 'public-catalogue'],
    queryFn: () => ApiClient.get<ShopProduct[]>('/api/v1/products'),
  });

  const products = useMemo(
    () => (Array.isArray(rawProducts) ? rawProducts : []),
    [rawProducts],
  );

  const counts = useMemo(() => {
    const pvc = products.filter((p) => resolveMaterial(p) === 'pvc').length;
    const metal = products.filter((p) => resolveMaterial(p) === 'metal').length;
    return { all: products.length, pvc, metal };
  }, [products]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (category !== 'all') {
      list = list.filter((p) => resolveMaterial(p) === category);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.colorName || '').toLowerCase().includes(q),
      );
    }
    if (sortBy === 'price-asc') {
      list.sort(
        (a, b) => Number(a.discountPrice ?? a.basePrice) - Number(b.discountPrice ?? b.basePrice),
      );
    } else if (sortBy === 'price-desc') {
      list.sort(
        (a, b) => Number(b.discountPrice ?? b.basePrice) - Number(a.discountPrice ?? a.basePrice),
      );
    } else if (sortBy === 'name-asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [products, category, searchQuery, sortBy]);

  const handleCustomize = (product: ShopProduct) => {
    const firstVariant = product.variants?.[0];
    savePendingPurchaseIntent({
      selectedProductId: product.id,
      selectedVariantId: firstVariant?.id || null,
      quantity: 1,
      source: 'dashboard-shop',
    });
    const studioPath = `/studio/${product.slug || product.id}${firstVariant ? `?variantId=${encodeURIComponent(firstVariant.id)}` : ''}`;
    if (!session?.user) {
      navigate(`/login?redirect=${encodeURIComponent(studioPath)}`);
      return;
    }
    navigate(studioPath);
  };

  const brandWord = `${brandConfig.name.toLowerCase()}.`;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#202C3F]">
            Purchase NFC Cards
          </h1>
          <span className="text-sm text-[#3B475B] tabular-nums">{products.length}</span>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 border-b border-[#DCE2EA]">
        <div className="flex items-center gap-6 overflow-x-auto scrollbar-none">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'pvc', label: `PVC (${counts.pvc})` },
              { id: 'metal', label: `Metal (${counts.metal})` },
            ] as const
          ).map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`relative pb-2 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-[#202C3F]' : 'text-[#3B475B] hover:text-[#202C3F]'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#202C3F]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 justify-between md:justify-end">
          <div className="relative flex items-center flex-1 md:w-56">
            <Search className="w-4 h-4 text-[#3B475B] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cards"
              aria-label="Search NFC cards"
              className="w-full h-10 pl-9 pr-4 rounded-full bg-[#E5E7EB] text-sm text-[#202C3F] placeholder:text-[#3B475B] focus:outline-none focus:ring-1 focus:ring-[#202C3F]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort cards"
            className="h-10 bg-transparent text-sm text-[#202C3F] focus:outline-none cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Content */}
      <div className="mt-8">
        {isLoading ? (
          <SkeletonLines rows={4} />
        ) : isError ? (
          <div aria-live="polite" className="py-16 text-center">
            <p className="text-base font-medium text-[#202C3F] mb-1">
              Unable to load NFC cards
            </p>
            <p className="text-sm text-[#3B475B] mb-5">Please check your connection and try again.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#202C3F] text-sm font-medium cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-base font-medium text-[#202C3F] mb-1">No matching cards</p>
            <p className="text-sm text-[#3B475B] mb-5">
              Try clearing your search or switching material filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSearchQuery('');
              }}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {filtered.map((product) => {
              const visual = getCardVisual(product);
              const cardImage = product.images?.[0]?.url || product.variants?.[0]?.imageUrl || product.imageUrl;
              const price = Number(product.discountPrice ?? product.basePrice);
              const inStock = product.isActive !== false;
              const materialLabel = resolveMaterial(product).toUpperCase();
              const finishLabel = product.colorName || product.variants?.[0]?.name || 'Standard';

              return (
                <article key={product.id} className="flex flex-col">
                  {/* Card Visual */}
                  {cardImage ? (
                    <div className="aspect-[1.586/1] w-full rounded-[18px] overflow-hidden shadow-[0_14px_34px_-12px_rgba(12,12,13,0.22)] mb-4 bg-[#E5E7EB]">
                      <img
                        src={cardImage}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      className={`aspect-[1.586/1] w-full rounded-[18px] p-5 flex flex-col justify-between shadow-[0_14px_34px_-12px_rgba(12,12,13,0.22)] mb-4 select-none ${visual.bg}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium tracking-tight lowercase">
                          {brandWord}
                        </span>
                        <span className="text-[11px] opacity-60">&#x2248;</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-label-caps uppercase tracking-[0.14em] opacity-70">
                        <span>{materialLabel}</span>
                        <span>{visual.tag}</span>
                      </div>
                    </div>
                  )}

                  {/* Title & Price */}
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-base font-medium text-[#202C3F] truncate">
                      {product.name}
                    </h2>
                    <span className="text-base font-semibold text-[#202C3F] tabular-nums shrink-0">
                      {formatInr(price)}
                    </span>
                  </div>

                  {/* Material + Stock Dot */}
                  <div className="flex items-center gap-2.5 mt-1 text-xs text-[#3B475B]">
                    <span>
                      {materialLabel} &middot; {finishLabel}
                    </span>
                    <StatusDot
                      tone={inStock ? 'green' : 'red'}
                      label={inStock ? 'In stock' : 'Out of stock'}
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-4 mt-4">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => handleCustomize(product)}
                      className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#202C3F] text-[#ffffff] text-xs font-medium hover:bg-[#151E2C] disabled:bg-[#e7e8e9] disabled:text-[#858384] disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {inStock ? 'Customize' : 'Out of stock'}
                    </button>
                    <Link
                      to={`/nfc-cards/${product.slug || product.id}`}
                      className="min-h-[44px] inline-flex items-center text-xs font-medium text-[#202C3F] hover:underline underline-offset-4"
                    >
                      Details
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
