import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowUpRight, RefreshCw, ShoppingBag } from 'lucide-react';
import { ApiClient } from '../services/api';
import {
  type CardProduct,
  formatInr,
  getCardFinish,
  getCardMaterial,
  getCardPrice,
} from '../components/taptch/WalletShowcase/walletTypes';
import { WalletCard } from '../components/taptch/WalletShowcase/WalletCard';

type CategoryFilter = 'all' | 'pvc' | 'metal';
type SortOrder = 'featured' | 'price-asc' | 'price-desc';

const FINISH_ORDER = ['Black', 'White', 'Silver', 'Gold', 'Rose Gold'];

export function NfcCardsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialMaterial = searchParams.get('material')?.toLowerCase();
  const [filter, setFilter] = useState<CategoryFilter>(
    initialMaterial === 'pvc' || initialMaterial === 'metal' ? initialMaterial : 'all',
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>('featured');

  const { data: products = [], isLoading, isError, refetch } = useQuery<CardProduct[]>({
    queryKey: ['products'],
    queryFn: async () => {
      const res = await ApiClient.get<{ products?: CardProduct[] } | CardProduct[]>('/api/v1/products');
      if (Array.isArray(res)) return res;
      if (res && Array.isArray(res.products)) return res.products;
      return [];
    },
    staleTime: 60_000,
    retry: 1,
  });

  const catalogProducts = useMemo(() => {
    const nonTest = products.filter(
      (p) => !(p.name.toLowerCase().includes('test') && Number(p.basePrice ?? 0) <= 10),
    );
    const source = nonTest.length > 0 ? nonTest : products;

    const filtered = source.filter((p) => {
      if (filter === 'all') return true;
      return getCardMaterial(p).toLowerCase() === filter;
    });

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'price-asc') {
        return getCardPrice(a) - getCardPrice(b);
      }
      if (sortOrder === 'price-desc') {
        return getCardPrice(b) - getCardPrice(a);
      }
      const matA = getCardMaterial(a);
      const matB = getCardMaterial(b);
      if (matA !== matB) return matA === 'PVC' ? -1 : 1;
      const idxA = FINISH_ORDER.indexOf(getCardFinish(a));
      const idxB = FINISH_ORDER.indexOf(getCardFinish(b));
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
  }, [products, filter, sortOrder]);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F3F4F6] text-[#202C3F] font-stitch-body">
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Page Header */}
        <header className="mb-8 flex flex-col items-start gap-2 border-b border-[#DCE2EA] pb-8 sm:mb-10">
          <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#64748B]">
            THE TAPTCH COLLECTION
          </span>
          <h1 className="font-stitch-display text-3xl font-semibold tracking-[-0.03em] text-[#202C3F] sm:text-5xl sm:leading-[1.08]">
            Find your signature card.
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[#3B475B] sm:text-base">
            Premium NFC business cards designed to make every introduction unforgettable.
          </p>
        </header>

        {/* Shopping Toolbar: Filters, Count & Sort */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-[#DCE2EA] bg-white p-1"
              role="tablist"
              aria-label="Filter NFC cards by category"
            >
              {(
                [
                  { id: 'all', label: 'All Products' },
                  { id: 'pvc', label: 'PVC' },
                  { id: 'metal', label: 'Metal' },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#202C3F] text-[#FFFFFF]'
                        : 'text-[#3B475B] hover:bg-[#F3F4F6] hover:text-[#202C3F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-medium text-[#64748B]">
              {catalogProducts.length} {catalogProducts.length === 1 ? 'product' : 'products'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="nfc-sort" className="text-xs font-medium text-[#64748B]">
              Sort by
            </label>
            <select
              id="nfc-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="rounded-xl border border-[#DCE2EA] bg-white px-3 py-2 text-xs font-semibold text-[#202C3F] focus:border-[#202C3F] focus:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Loading / Error / Product Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-4 rounded-2xl border border-[#DCE2EA] bg-white p-5"
              >
                <div className="aspect-[1.585/1] w-full animate-pulse rounded-xl bg-[#DCE2EA]/60" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#DCE2EA]/60" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-[#DCE2EA]/60" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-red-200 bg-white p-8 text-center">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h2 className="mt-3 text-base font-semibold text-[#202C3F]">
              Unable to load NFC card catalog
            </h2>
            <p className="mt-1 text-sm text-[#3B475B]">
              Please check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#202C3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#151E2C]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {catalogProducts.map((product) => {
              const material = getCardMaterial(product);
              const finish = getCardFinish(product);
              const price = getCardPrice(product);

              return (
                <article
                  key={product.id}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DCE2EA] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#202C3F]/30 hover:shadow-[0_14px_30px_rgba(32,44,63,0.08)]"
                >
                  <div>
                    {/* Product Visual */}
                    <Link
                      to={`/nfc-cards/${product.slug}`}
                      className="block overflow-hidden rounded-xl bg-[#F3F4F6] p-3"
                    >
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          className="aspect-[1.585/1] w-full rounded-lg object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="transition-transform duration-300 group-hover:scale-[1.02]">
                          <WalletCard material={material} finish={finish} />
                        </div>
                      )}
                    </Link>

                    {/* Metadata */}
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                        {material} Collection
                      </span>
                      <span className="text-sm font-semibold text-[#202C3F]">
                        {formatInr(price)}
                      </span>
                    </div>

                    <h2 className="font-stitch-display mt-1.5 text-base font-semibold tracking-tight text-[#202C3F]">
                      <Link to={`/nfc-cards/${product.slug}`} className="hover:underline">
                        {product.name}
                      </Link>
                    </h2>

                    {product.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#3B475B]">
                        {product.description}
                      </p>
                    )}
                  </div>

                  {/* Shopping Actions */}
                  <div className="mt-5 flex items-center gap-2.5 pt-3 border-t border-[#DCE2EA]">
                    <Link
                      to={`/nfc-cards/${product.slug}`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCE2EA] px-3 py-2 text-xs font-semibold text-[#202C3F] transition-colors hover:bg-[#F3F4F6]"
                    >
                      <span>View Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/checkout?productId=${product.id}&finish=${encodeURIComponent(finish)}&qty=1`,
                        )
                      }
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#202C3F] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#151E2C]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Buy Now</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default NfcCardsPage;
