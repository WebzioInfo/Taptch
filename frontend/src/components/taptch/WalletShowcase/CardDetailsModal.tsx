import { type MouseEvent, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CreditCard, Minus, Plus, ShieldCheck, Wifi, X } from 'lucide-react';
import {
  type CardProduct,
  formatInr,
  getCardMaterial,
  getCardPrice,
  getSwatchBgStyle,
} from './walletTypes';
import { WalletCard } from './WalletCard';

export interface FinishOption {
  product: CardProduct;
  material: 'PVC' | 'Metal';
  finish: string;
}

interface CardDetailsModalProps {
  product: CardProduct;
  selectedFinish: string;
  availableOptions: FinishOption[];
  qty: number;
  onSelectFinish: (option: FinishOption) => void;
  onChangeQty: (next: number) => void;
  onCustomize: () => void;
  onCheckout: () => void;
  onClose: () => void;
}

export function CardDetailsModal({
  product,
  selectedFinish,
  availableOptions,
  qty,
  onSelectFinish,
  onChangeQty,
  onCustomize,
  onCheckout,
  onClose,
}: CardDetailsModalProps) {
  const material = getCardMaterial(product);
  const price = getCardPrice(product);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} details`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      onClick={(e: MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-[#0B0E14]/55 backdrop-blur-[5px] flex items-end lg:items-center justify-center px-0 sm:px-6 pt-16 pb-0 lg:py-8 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-[440px] bg-[#14171C]/95 text-[#FFFFFF] border border-[#2D333E] rounded-t-[20px] lg:rounded-[16px] p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close card details"
          title="Return to wallet"
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-[#22262E] border border-[#343A46] text-[#FFFFFF] inline-flex items-center justify-center hover:bg-[#2E3440] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Shared-element foreground card preview */}
        <div className="w-full max-w-[290px] mx-auto pt-1 drop-shadow-[0_20px_35px_rgba(0,0,0,0.55)]">
          <WalletCard
            material={material}
            finish={selectedFinish}
            layoutId={`wallet-card-${product.id}`}
          />
        </div>

        <div className="flex flex-col gap-1 pt-1">
          <span className="font-stitch-mono text-[11px] text-[#9CA3AF] uppercase tracking-[0.14em]">
            {material} · {selectedFinish}
          </span>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-stitch-display text-[22px] font-semibold text-[#FFFFFF] leading-tight">
              {product.name}
            </h2>
            <span className="font-stitch-display text-[20px] font-semibold text-[#FFFFFF] tabular-nums shrink-0">
              {formatInr(price)}
            </span>
          </div>
          {product.description && (
            <p className="text-[13px] text-[#9CA3AF] leading-relaxed pt-0.5">{product.description}</p>
          )}
        </div>

        {/* Finish Swatches */}
        <div className="flex items-center justify-between border-t border-[#262B35] pt-3">
          <span className="text-[12px] font-medium text-[#9CA3AF]">Finish</span>
          <div className="flex items-center gap-2" role="radiogroup" aria-label="Select finish">
            {availableOptions.map((opt) => {
              const active = opt.finish.toLowerCase() === selectedFinish.toLowerCase();
              return (
                <button
                  key={opt.product.id + opt.finish}
                  type="button"
                  onClick={() => onSelectFinish(opt)}
                  aria-label={opt.finish}
                  title={opt.finish}
                  style={{ background: getSwatchBgStyle(opt.material, opt.finish) }}
                  className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                    active
                      ? 'ring-2 ring-offset-2 ring-offset-[#14171C] ring-[#FFFFFF] scale-110'
                      : 'border border-[#3A404D] hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* NFC Features */}
        <div className="border-t border-[#262B35] pt-3 flex flex-col gap-2 text-[13px] text-[#D1D5DB]">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-4 h-4 rotate-90 text-[#9CA3AF] shrink-0" aria-hidden="true" />
            <span>NFC Enabled — Instant contactless tap</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
            <span>Premium {material} Finish</span>
          </div>
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
            <span>Customizable Design</span>
          </div>
        </div>

        {/* Quantity */}
        <div className="flex items-center justify-between border-t border-[#262B35] pt-3">
          <span className="text-[12px] font-medium text-[#9CA3AF]">Quantity</span>
          <div className="inline-flex items-center border border-[#2D333E] rounded-[6px] bg-[#1C2028]">
            <button
              type="button"
              onClick={() => onChangeQty(Math.max(1, qty - 1))}
              aria-label="Decrease quantity"
              className="w-9 h-9 flex items-center justify-center text-[#FFFFFF] hover:bg-[#262B35] rounded-l-[6px] cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-9 text-center font-stitch-mono text-[13px] text-[#FFFFFF] tabular-nums">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => onChangeQty(Math.min(50, qty + 1))}
              aria-label="Increase quantity"
              className="w-9 h-9 flex items-center justify-center text-[#FFFFFF] hover:bg-[#262B35] rounded-r-[6px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCustomize}
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-[8px] border border-[#343A46] bg-[#1C2028] text-[#FFFFFF] text-[14px] font-semibold hover:border-[#FFFFFF] transition-colors cursor-pointer"
          >
            Customize
          </button>
          <button
            type="button"
            onClick={onCheckout}
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-[8px] bg-[#FFFFFF] text-[#14171C] text-[14px] font-semibold hover:bg-[#E5E7EB] transition-colors cursor-pointer"
          >
            Continue to checkout · {formatInr(price * qty)}
          </button>
        </div>

        <Link
          to={`/shop/${encodeURIComponent(product.slug || product.id)}`}
          className="text-[12px] font-medium text-[#9CA3AF] hover:text-[#FFFFFF] underline underline-offset-4 w-fit mx-auto"
        >
          View full specifications &rsaquo;
        </Link>
      </motion.div>
    </motion.div>
  );
}
