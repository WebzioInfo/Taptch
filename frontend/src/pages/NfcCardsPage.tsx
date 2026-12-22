import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search } from 'lucide-react';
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
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('featured');

  const { data: products = [], isLoading, isError, refetch } = useQuery<CardProduct[]>({
    queryKey: ['public', 'products'],
    queryFn: async () => {
      const res = await ApiClient.get<{ products?: CardProduct[] } | CardProduct[]>('/api/v1/products');
      if (Array.isArray(res)) return res;
      if (res && Array.isArray(res.products)) return res.products;
      return [];
    },
    staleTime: 60_000,
    retry: 1,
  });

  const orderedAllProducts = useMemo(() => {
    const nonTest = products.filter(
      (p) => !(p.name.toLowerCase().includes('test') && Number(p.basePrice ?? 0) <= 10),
    );
    const source = nonTest;
    return [...source].sort((a, b) => {
      const matA = getCardMaterial(a);
      const matB = getCardMaterial(b);
      if (matA !== matB) return matA === 'PVC' ? -1 : 1;
      const idxA = FINISH_ORDER.indexOf(getCardFinish(a));
      const idxB = FINISH_ORDER.indexOf(getCardFinish(b));
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
  }, [products]);

  const catalogProducts = useMemo(() => {
    const filtered = orderedAllProducts.filter((p) => {
      if (![p.name, getCardMaterial(p), getCardFinish(p), p.description].join(' ').toLowerCase().includes(search.trim().toLowerCase())) return false;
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
      return 0;
    });
  }, [orderedAllProducts, filter, sortOrder, search]);


  const clear = () => { setFilter('all'); setSearch(''); };
  const count = catalogProducts.length;
  return <div className="bg-white text-[#141b26]">
    <div className="mx-auto max-w-[1320px] px-4 pb-16 pt-5 sm:px-8 lg:px-14">
      <header className="grid overflow-hidden rounded-2xl bg-[#101319] text-white md:grid-cols-[1.15fr_0.85fr] md:max-h-[176px]">
        <div className="flex flex-col justify-center gap-2 px-6 py-5 sm:flex-row sm:items-center sm:justify-between md:flex-col md:items-start md:justify-center lg:px-8">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[.18em] text-[#c3cbd6]">Taptch Shop</p>
            <h1 className="mt-1 text-2xl font-medium leading-tight tracking-[-.04em] sm:text-3xl">NFC business cards</h1>
            <p className="mt-1 max-w-md text-xs text-[#d0d6df] sm:text-sm">Choose a finish, customize your design, and share with a tap.</p>
          </div>
          <Link className="mt-2 inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-black hover:bg-slate-100 transition-colors" to="/templates">Browse profile templates <ArrowUpRight size={14} /></Link>
        </div>
        <img className="hidden h-full max-h-[176px] w-full object-cover object-center md:block" src="/assets/products/premium-product-lineup.webp" alt="Taptch NFC card finishes" />
      </header>
      <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium tracking-[-.03em] sm:text-2xl">Choose your card</h2>
        <span aria-live="polite" className="text-sm text-slate-600">{isLoading ? 'Loading cards…' : count + (count === 1 ? ' product' : ' products')}</span>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Material" className="flex w-full flex-wrap gap-1 md:w-auto">
          {(['all', 'pvc', 'metal'] as const).map(key => {
            const total = orderedAllProducts.filter(p => key === 'all' || getCardMaterial(p).toLowerCase() === key).length;
            return <button key={key} role="tab" aria-selected={filter === key} aria-controls="shop-results"
              onClick={() => setFilter(key)} onKeyDown={e => {
                if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                const tabs = Array.from(e.currentTarget.parentElement!.querySelectorAll('button'));
                const next = tabs[(tabs.indexOf(e.currentTarget) + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
                next.focus(); next.click();
              }}
              className={'min-h-11 rounded-full px-3 text-sm font-medium sm:px-4 ' + (filter === key ? 'bg-[#161e2b] text-white' : 'bg-[#f2f4f6] hover:bg-slate-200')}>
              {key === 'all' ? 'All cards' : <>{key === 'metal' ? 'Metal' : 'PVC'}<span className="sr-only"> NFC Cards</span></>} ({total})
            </button>;
          })}
        </div>
        <label className="flex min-h-11 min-w-[145px] flex-1 items-center gap-2 rounded-full border px-4 lg:ml-auto lg:max-w-60">
          <Search size={17} /><input type="search" aria-label="Search cards" placeholder="Search cards" className="w-full min-w-0 !border-0 !bg-transparent text-sm" value={search} onChange={e => setSearch(e.target.value)} />
        </label>
        <select aria-label="Sort by" className="min-h-11 rounded-full border bg-white px-3 text-sm" value={sortOrder} onChange={e => setSortOrder(e.target.value as SortOrder)}>
          <option value="featured">Featured</option><option value="price-asc">Price ↑</option><option value="price-desc">Price ↓</option>
        </select>
      </div>
      <div id="shop-results" role="tabpanel">
        {isError ? <div role="alert">Cards are unavailable right now. <button className="underline" onClick={() => refetch()}>Try again</button></div> :
          !isLoading && !count ? <div className="py-10 text-center">No cards match that. <button className="underline" onClick={clear}>Clear filters</button></div> :
            <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {isLoading ? [1, 2, 3].map(i => <div key={i} className="aspect-square rounded-3xl bg-slate-100 motion-safe:animate-pulse" />) :
                catalogProducts.map(product => {
                  const finish = getCardFinish(product);
                  const material = getCardMaterial(product);
                  const sold = product.isActive === false || product.inStock === false;
                  const path = '/shop/' + encodeURIComponent(product.slug);
                  return <article key={product.id} className={'group flex flex-col ' + (sold ? 'opacity-55' : '')}>
                    <Link aria-label={'View Details for ' + product.name} to={path} className="relative grid aspect-[1.28] place-items-center overflow-hidden rounded-3xl bg-[#f1f3f5]">
                      {product.imageUrl ? <img className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform group-hover:scale-105" src={product.imageUrl} alt={product.name} loading="lazy" /> :
                        <div className="w-4/5"><WalletCard material={material} finish={finish} /></div>}
                      <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1.5 text-xs font-medium">{sold ? 'Out of stock' : material}</span>
                    </Link>
                    <div className="mb-2 mt-5 flex justify-between gap-3">
                      <h3 className="text-xl font-medium tracking-tight"><Link to={path}>{product.name}</Link></h3>
                      <strong className="text-lg font-medium">{formatInr(getCardPrice(product))}</strong>
                    </div>
                    <p className="mb-5 line-clamp-2 text-sm text-slate-600">{product.description || finish}</p>
                    <button disabled={sold} onClick={() => navigate('/studio/' + encodeURIComponent(product.id) + '?finish=' + encodeURIComponent(finish) + '&qty=1')}
                      className="mt-auto flex min-h-12 items-center justify-between rounded-full border border-slate-300 px-5 text-sm font-medium enabled:hover:bg-slate-900 enabled:hover:text-white">
                      {sold ? 'Out of stock' : 'Customize card'} <ArrowUpRight size={18} />
                    </button>
                  </article>;
                })}
            </div>}
      </div>
      <section className="mt-16 grid gap-6 rounded-3xl bg-[#f3f5f7] p-7 md:grid-cols-2 md:p-12">
        <h2 className="text-3xl font-medium tracking-tight">PVC or metal? Quick answer.</h2>
        <div className="space-y-4"><p>PVC is lightweight for everyday use. Metal feels heavier and comes in brushed finishes. Both open a digital profile on a compatible NFC phone.</p>
          <h3 className="font-medium">Your card, your finish, your first tap.</h3>
          <p>Choose a card, customize the print and connect your profile. Visitors can tap to open your page and save your contact details.</p>
          <Link className="inline-block underline" to="/benefits">Compare personal and business profiles</Link>
        </div>
      </section>
    </div>
  </div>;
}

export default NfcCardsPage;
