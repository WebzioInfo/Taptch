import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { LockOpen, RotateCcw } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import {
  type CardProduct,
  getCardFinish,
  getCardMaterial,
} from '../WalletShowcase/walletTypes';
import { SelectedCardDetails } from './SelectedCardDetails';
import type { WalletPouchMachineState } from './Wallet3DPouchScene';

const Wallet3DPouchScene = lazy(() => import('./Wallet3DPouchScene'));

const FINISH_ORDER = ['Black', 'White', 'Silver', 'Gold', 'Rose Gold'];

class SceneErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function InteractiveWalletSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const walletStageRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedRef = useRef(false);
  const [shouldLoad3D, setShouldLoad3D] = useState(false);
  const [openTriggerCount, setOpenTriggerCount] = useState(0);
  const [machineState, setMachineState] = useState<WalletPouchMachineState>('CLOSED');
  const [selectedCard, setSelectedCard] = useState<CardProduct | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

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

  const walletCards = useMemo(() => {
    const nonTest = products.filter(
      (p) => !(p.name.toLowerCase().includes('test') && Number(p.basePrice ?? 0) <= 10),
    );
    const source = nonTest.length > 0 ? nonTest : products;
    return [...source]
      .sort((a, b) => {
        const matA = getCardMaterial(a);
        const matB = getCardMaterial(b);
        if (matA !== matB) return matA === 'PVC' ? -1 : 1;
        const idxA = FINISH_ORDER.indexOf(getCardFinish(a));
        const idxB = FINISH_ORDER.indexOf(getCardFinish(b));
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      })
      .slice(0, 6);
  }, [products]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoad3D(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoad3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleSelectCard = (product: CardProduct) => {
    setSelectedCard((prev) => {
      const next = prev?.id === product.id ? null : product;
      setMachineState(next ? 'CARD_SELECTED' : 'CARDS_REVEALED');
      return next;
    });
  };

  const handleCloseWallet = () => {
    if (machineState !== 'CARDS_REVEALED' && machineState !== 'CARD_SELECTED') return;
    setSelectedCard(null);
    setMachineState('CLOSING');
  };

  const isOpen = machineState === 'CARDS_REVEALED' || machineState === 'CARD_SELECTED';
  const isExpanded = machineState !== 'CLOSED';

  useEffect(() => {
    const headerEl = headerRef.current;
    const stageEl = walletStageRef.current;
    if (!headerEl || !stageEl) return;

    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const closedHeaderY = isDesktop
      ? Math.round(Math.min(72, Math.max(48, vh * 0.07)))
      : Math.round(Math.min(48, Math.max(28, vh * 0.045)));
    const isInitialMount = !hasAnimatedRef.current;
    hasAnimatedRef.current = true;
    const dur = isInitialMount || prefersReducedMotion ? 0.01 : 0.8;

    gsap.killTweensOf([headerEl, stageEl]);
    gsap.to(headerEl, {
      y: isExpanded ? 0 : closedHeaderY,
      duration: dur,
      ease: 'power3.inOut',
    });
    gsap.to(stageEl, {
      y: 0,
      scale: isExpanded ? 1 : 1.09,
      duration: dur,
      ease: 'power3.inOut',
    });
  }, [isExpanded, prefersReducedMotion]);

  const fallbackView = (
    <div className="flex h-full w-full items-center justify-center p-6">
      <img
        src="/assets/taptch/wallet/frame_01.png"
        alt="Taptch black leather card pouch"
        className="max-h-[280px] w-auto object-contain drop-shadow-xl"
      />
    </div>
  );

  return (
    <section
      ref={sectionRef}
      aria-label="Interactive Leather NFC Card Pouch"
      className="relative min-h-[calc(100svh-4.5rem)] lg:h-[calc(100svh-4.5rem)] flex flex-col justify-between overflow-hidden bg-[#FAF9F5] py-4 sm:py-5 text-[#202C3F] border-b border-[#DCE2EA]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.98) 0%, rgba(247,246,241,0.92) 68%, #EFECE3 100%)',
      }}
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 flex flex-col items-center text-center">
        <div ref={headerRef} className="flex flex-col items-center text-center will-change-transform">
          <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#64748B]">
            THE TAPTCH COLLECTION
          </span>
          <h2 className="font-stitch-display mt-2 text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#202C3F] sm:leading-[1.08]">
            Your identity, beautifully carried.
          </h2>
          <p className="mt-2 max-w-md text-sm sm:text-base text-[#3B475B]">
            Discover a smarter way to carry and share your identity.
          </p>
        </div>

        {/* Main 3D Wallet Stage + Responsive Details Panel */}
        <div className="relative mt-2 sm:mt-3 w-full flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-10">
          <div
            ref={walletStageRef}
            className="relative mx-auto w-full max-w-[520px] h-[440px] sm:h-[465px] will-change-transform [&_canvas]:!w-full [&_canvas]:!h-full"
          >
            {shouldLoad3D ? (
              <SceneErrorBoundary fallback={fallbackView}>
                <Suspense
                  fallback={
                    <div className="flex h-full w-full items-center justify-center">
                      <div className="h-72 w-56 animate-pulse rounded-3xl bg-[#DCE2EA]/70" />
                    </div>
                  }
                >
                  <Wallet3DPouchScene
                    products={walletCards}
                    machineState={machineState}
                    selectedCardId={selectedCard?.id ?? null}
                    openTriggerCount={openTriggerCount}
                    prefersReducedMotion={prefersReducedMotion}
                    onPhaseChange={setMachineState}
                    onSelectCard={handleSelectCard}
                  />
                </Suspense>
              </SceneErrorBoundary>
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <div className="h-72 w-56 animate-pulse rounded-3xl bg-[#DCE2EA]/70" />
              </div>
            )}

            {isOpen && (
              <button
                type="button"
                onClick={handleCloseWallet}
                className="absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#202C3F] shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>

          {selectedCard && isOpen && (
            <SelectedCardDetails
              product={selectedCard}
              onBackToStack={() => {
                setSelectedCard(null);
                setMachineState('CARDS_REVEALED');
              }}
            />
          )}
        </div>

        <p className="mt-2 min-h-[16px] text-xs font-medium text-[#64748B]">
          {machineState === 'CLOSED'
            ? ''
            : isOpen
              ? 'Select a card to explore its finish.'
              : 'Opening wallet…'}
        </p>
      </div>

      {machineState === 'CLOSED' && (
        <button
          type="button"
          onClick={() => setOpenTriggerCount((c) => c + 1)}
          className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B1424] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-[#162238] hover:shadow-md active:scale-[0.98] cursor-pointer whitespace-nowrap"
        >
          <LockOpen className="h-4 w-4" />
          <span>Open Wallet</span>
        </button>
      )}
    </section>
  );
}
