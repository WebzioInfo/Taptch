import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { useWalletAnimation } from '../../../hooks/useWalletAnimation';
import { WalletFrameAnimation } from './WalletFrameAnimation';
import { CardDetailsModal, type FinishOption } from './CardDetailsModal';
import {
  type CardProduct,
  getCardFinish,
  getCardMaterial,
} from './walletTypes';

type WalletFilter = 'all' | 'pvc' | 'metal';

const FINISH_ORDER = ['Black', 'White', 'Silver', 'Gold', 'Rose Gold'];

export function LandingWalletShowcase() {
  const navigate = useNavigate();

  const { data: products = [] } = useQuery<CardProduct[]>({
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

  const {
    walletState,
    setWalletState,
    openWallet,
    closeWallet,
  } = useWalletAnimation();

  const [filter, setFilter] = useState<WalletFilter>('all');
  const [selectedCard, setSelectedCard] = useState<CardProduct | null>(null);
  const [selectedFinish, setSelectedFinish] = useState<string>('Black');
  const [qty, setQty] = useState<number>(1);

  const orderedProducts = useMemo(() => {
    const nonTest = products.filter(
      (p) => !(p.name.toLowerCase().includes('test') && Number(p.basePrice ?? 0) <= 10),
    );
    const source = nonTest.length > 0 ? nonTest : products;
    return [...source].sort((a, b) => {
      const matA = getCardMaterial(a);
      const matB = getCardMaterial(b);
      if (matA !== matB) return matA === 'PVC' ? -1 : 1;
      const idxA = FINISH_ORDER.indexOf(getCardFinish(a));
      const idxB = FINISH_ORDER.indexOf(getCardFinish(b));
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
  }, [products]);

  const handleSelectCard = useCallback(
    (product: CardProduct) => {
      if (walletState !== 'open' || selectedCard !== null) return;
      setSelectedCard(product);
      setSelectedFinish(getCardFinish(product));
      setQty(1);
      setWalletState('details');
    },
    [walletState, selectedCard, setWalletState],
  );

  const handleCloseDetails = useCallback(() => {
    setSelectedCard(null);
    setWalletState('open');
  }, [setWalletState]);

  const handleSelectFinishOption = useCallback((option: FinishOption) => {
    setSelectedCard(option.product);
    setSelectedFinish(option.finish);
  }, []);

  const availableOptions = useMemo<FinishOption[]>(
    () =>
      orderedProducts.map((p) => ({
        product: p,
        material: getCardMaterial(p),
        finish: getCardFinish(p),
      })),
    [orderedProducts],
  );

  const isClosedView = walletState === 'closed' || walletState === 'closing';
  const showOpenControls = walletState === 'open' || walletState === 'details';

  return (
    <section className="min-h-[calc(100vh-4.5rem)] flex items-center bg-[#F3F4F6] py-10 lg:py-12 border-b border-[#DCE2EA]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col items-center text-center">
        <span className="mb-2 font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#64748B]">
          TAPTCH COLLECTION
        </span>
        <h2 className="font-stitch-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#202C3F] sm:leading-[1.08]">
          Your identity. Always within reach.
        </h2>
        <p className="mt-2 mb-6 sm:mb-8 text-sm sm:text-base text-[#3B475B] max-w-md">
          Explore our collection of premium NFC cards.
        </p>

        {/* Interactive 3D Bifold Wallet Stage (stays on landing page, never navigates) */}
        <WalletFrameAnimation
          walletState={walletState}
          products={orderedProducts}
          filter={filter}
          selectedCardId={selectedCard?.id ?? null}
          onOpenWallet={openWallet}
          onSelectCard={handleSelectCard}
        />

        {/* Fixed-Height Persistent Control Bar */}
        <div className="mt-6 flex min-h-[96px] w-full max-w-[740px] flex-col items-center justify-center text-center sm:mt-8">
          {isClosedView ? (
            <>
              <button
                type="button"
                onClick={openWallet}
                className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-[#202C3F] px-7 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#FFFFFF] shadow-[0_12px_30px_rgba(32,44,63,0.22)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#151E2C]"
              >
                OPEN YOUR WALLET
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="mt-3 text-xs font-medium text-[#64748B]">
                6 handcrafted PVC &amp; Metal NFC cards inside.
              </p>
            </>
          ) : (
            <>
              <div className="flex w-full items-center justify-between gap-3">
                <div
                  className="inline-flex items-center gap-1 rounded-xl border border-[#DCE2EA] bg-white p-1 shadow-xs"
                  role="tablist"
                  aria-label="Filter NFC cards by material"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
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
                            ? 'bg-[#202C3F] text-[#FFFFFF] shadow-xs'
                            : 'text-[#3B475B] hover:bg-[#F3F4F6] hover:text-[#202C3F]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={closeWallet}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white px-4 py-2 text-xs font-semibold text-[#202C3F] shadow-xs transition-colors hover:bg-[#F3F4F6]"
                >
                  <X className="h-3.5 w-3.5" />
                  Close Wallet
                </button>
              </div>
              <p className="mt-2.5 text-xs font-medium text-[#64748B]">
                Select any card inside the wallet to inspect its finish, or{' '}
                <Link to="/nfc-cards" className="underline hover:text-[#202C3F]">
                  browse the full catalogue
                </Link>
                .
              </p>
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {selectedCard && (
          <CardDetailsModal
            product={selectedCard}
            selectedFinish={selectedFinish}
            availableOptions={availableOptions}
            qty={qty}
            onSelectFinish={handleSelectFinishOption}
            onChangeQty={setQty}
            onCustomize={() =>
              navigate(
                `/studio/${selectedCard.id}?finish=${encodeURIComponent(selectedFinish)}&qty=${qty}`,
              )
            }
            onAddToCart={() =>
              navigate(
                `/checkout?productId=${selectedCard.id}&finish=${encodeURIComponent(selectedFinish)}&qty=${qty}`,
              )
            }
            onClose={handleCloseDetails}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
