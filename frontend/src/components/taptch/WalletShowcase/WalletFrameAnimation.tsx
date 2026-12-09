import { motion, useReducedMotion } from 'framer-motion';
import type { WalletState } from '../../../hooks/useWalletAnimation';
import {
  type CardProduct,
  formatInr,
  getCardFinish,
  getCardMaterial,
  getCardPrice,
} from './walletTypes';
import { WalletCard } from './WalletCard';

interface WalletFrameAnimationProps {
  walletState: WalletState;
  products: CardProduct[];
  filter: 'all' | 'pvc' | 'metal';
  selectedCardId: string | null;
  onOpenWallet: () => void;
  onSelectCard: (product: CardProduct) => void;
}

const WALLET_EASE = [0.22, 1, 0.36, 1] as const;

export function WalletFrameAnimation({
  walletState,
  products,
  filter,
  selectedCardId,
  onOpenWallet,
  onSelectCard,
}: WalletFrameAnimationProps) {
  const prefersReducedMotion = useReducedMotion();
  const isClosed = walletState === 'closed' || walletState === 'closing';
  const isOpenInteractive = walletState === 'open' || walletState === 'details';
  const displayCards = products.slice(0, 6);
  const transitionDuration = prefersReducedMotion ? 0.01 : 1.35;

  return (
    <div className="w-full flex flex-col items-center">
      {/* Persistent 3D Bifold Wallet Stage (stable height across closed & open states) */}
      <div
        className="relative w-full max-w-[820px] h-[240px] sm:h-[340px] md:h-[460px] flex items-center justify-center select-none"
        style={{ perspective: '1800px' }}
      >
        {/* 3D Wallet Wrapper: shifts -25% when closed so the folded cover stays dead-center */}
        <motion.div
          initial={false}
          animate={{ x: isClosed ? '-25%' : '0%' }}
          transition={{ duration: transitionDuration, ease: WALLET_EASE }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-[92%] max-w-[740px] aspect-[2/1.28] flex items-stretch"
        >
          {/* ================= LEFT WING (Outer Cover + Inner Left Leather) ================= */}
          <motion.div
            initial={false}
            animate={{ rotateY: isClosed ? 176 : 8 }}
            transition={{ duration: transitionDuration, ease: WALLET_EASE }}
            style={{
              transformStyle: 'preserve-3d',
              transformOrigin: 'right center',
            }}
            className="relative w-1/2 h-full z-20"
          >
            {/* Front Face (visible when OPEN): Inner Left Leather Surface */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className="absolute inset-0 rounded-l-[18px] rounded-r-[4px] bg-gradient-to-br from-[#1C1D21] via-[#121316] to-[#0B0C0E] border border-[#2C2E35] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08),0_20px_40px_rgba(0,0,0,0.45)] overflow-hidden"
            >
              {/* Subtle leather grain */}
              <div
                className="absolute inset-0 opacity-25 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(255,255,255,0.12) 0.5px, transparent 0.5px)',
                  backgroundSize: '3px 3px',
                }}
              />
              {/* Perimeter stitching */}
              <div className="absolute inset-[10px] rounded-l-[12px] rounded-r-[2px] border border-dashed border-white/20 pointer-events-none" />
              {/* Embossed Taptch Logo */}
              <div className="relative z-10 p-5 sm:p-7">
                <span className="text-lg sm:text-2xl font-semibold tracking-tight text-white/20 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] select-none">
                  Taptch
                </span>
              </div>
            </div>

            {/* Back Face (visible when CLOSED): Outer Left Leather Cover */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className="absolute inset-0 rounded-r-[18px] rounded-l-[6px] bg-gradient-to-br from-[#1E1F24] via-[#121316] to-[#0A0A0C] border border-[#2D2F36] shadow-[0_24px_50px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.1)] overflow-hidden"
            >
              {/* Leather grain */}
              <div
                className="absolute inset-0 opacity-30 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(255,255,255,0.14) 0.5px, transparent 0.5px)',
                  backgroundSize: '3px 3px',
                }}
              />
              {/* Perimeter stitching */}
              <div className="absolute inset-[10px] rounded-r-[12px] rounded-l-[3px] border border-dashed border-white/25 pointer-events-none" />
              {/* Embossed Taptch Logo on Cover */}
              <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-7">
                <span className="text-lg sm:text-2xl font-semibold tracking-tight text-white/25 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                  Taptch
                </span>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.22em] text-white/25">
                  Handcrafted Leather
                </span>
              </div>

              {/* Clickable Closed Wallet Hitbox */}
              {walletState === 'closed' && (
                <button
                  type="button"
                  onClick={onOpenWallet}
                  aria-label="Open Your Wallet"
                  className="absolute inset-0 z-20 w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-r-[18px]"
                />
              )}
            </div>
          </motion.div>

          {/* ================= CENTRAL FOLDING SPINE ================= */}
          <div className="w-[6px] sm:w-[10px] h-full bg-gradient-to-r from-[#090A0C] via-[#1A1B20] to-[#090A0C] border-y border-[#2A2C32] z-10 shrink-0 shadow-inner" />

          {/* ================= RIGHT WING (Inner Right Pockets + Outer Back) ================= */}
          <motion.div
            initial={false}
            animate={{ rotateY: isClosed ? 0 : -8 }}
            transition={{ duration: transitionDuration, ease: WALLET_EASE }}
            style={{
              transformStyle: 'preserve-3d',
              transformOrigin: 'left center',
            }}
            className="relative w-1/2 h-full z-10"
          >
            {/* Front Face (visible when OPEN): Inner Right Leather Panel with 6 Stitched Pockets */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className="absolute inset-0 rounded-r-[18px] rounded-l-[4px] bg-gradient-to-bl from-[#1C1D21] via-[#121316] to-[#0B0C0E] border border-[#2C2E35] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08),0_20px_40px_rgba(0,0,0,0.45)] overflow-hidden p-3 sm:p-5"
            >
              {/* Subtle leather grain */}
              <div
                className="absolute inset-0 opacity-25 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(255,255,255,0.12) 0.5px, transparent 0.5px)',
                  backgroundSize: '3px 3px',
                }}
              />
              {/* Perimeter stitching */}
              <div className="absolute inset-[10px] rounded-r-[12px] rounded-l-[2px] border border-dashed border-white/20 pointer-events-none" />

              {/* 6 Vertically Arranged Leather Card Pockets */}
              <div className="relative z-10 h-full w-full grid grid-rows-6 gap-1 sm:gap-1.5 py-1 px-1 sm:px-2">
                {displayCards.map((card) => {
                  const mat = getCardMaterial(card);
                  const fin = getCardFinish(card);
                  const price = getCardPrice(card);
                  const dimmed = filter !== 'all' && filter !== mat.toLowerCase();
                  const isSelected = selectedCardId === card.id;

                  return (
                    <div
                      key={card.id}
                      className="relative w-full h-full min-h-0 overflow-hidden rounded-[6px]"
                    >
                      {/* Recessed pocket shadow */}
                      <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-black/70 to-transparent z-0 pointer-events-none" />

                      {/* Partially Inserted Interactive NFC Card */}
                      <button
                        type="button"
                        onClick={() => isOpenInteractive && !dimmed && onSelectCard(card)}
                        disabled={!isOpenInteractive || dimmed}
                        aria-label={`${card.name} · ${formatInr(price)}`}
                        className={`relative z-10 w-full h-full flex items-start overflow-hidden text-left rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-all duration-200 ${
                          !isOpenInteractive
                            ? 'pointer-events-none'
                            : dimmed
                              ? 'opacity-30 pointer-events-none'
                              : 'cursor-pointer hover:-translate-y-0.5'
                        }`}
                      >
                        {!isSelected && (
                          <WalletCard
                            material={mat}
                            finish={fin}
                            layoutId={`wallet-card-${card.id}`}
                            compact
                          />
                        )}
                      </button>

                      {/* Leather Pocket Lip (occludes lower portion of card) */}
                      <div className="absolute inset-x-0 bottom-0 h-[36%] z-20 pointer-events-none bg-gradient-to-b from-[#17181C] to-[#101114] border-t border-white/15 shadow-[0_-4px_10px_rgba(0,0,0,0.7)]">
                        <div className="absolute inset-x-1 top-[3px] border-t border-dashed border-white/25" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Back Face: Outer Right Leather Panel */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className="absolute inset-0 rounded-l-[18px] rounded-r-[6px] bg-gradient-to-bl from-[#1C1D21] via-[#121316] to-[#0A0A0C] border border-[#2D2F36]"
            />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
