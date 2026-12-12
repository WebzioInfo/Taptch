import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import {
  type CardProduct,
  formatInr,
  getCardFinish,
  getCardMaterial,
  getCardPrice,
} from '../WalletShowcase/walletTypes';
import { WalletCard } from '../WalletShowcase/WalletCard';

interface SelectedCardDetailsProps {
  product: CardProduct;
  onBackToStack: () => void;
}

export function SelectedCardDetails({
  product,
  onBackToStack,
}: SelectedCardDetailsProps) {
  const navigate = useNavigate();
  const material = getCardMaterial(product);
  const finish = getCardFinish(product);
  const price = getCardPrice(product);

  return (
    <div className="w-full max-w-[380px] rounded-2xl border border-[#DCE2EA] bg-white p-5 sm:p-6 text-left text-[#202C3F] shadow-[0_20px_50px_rgba(32,44,63,0.10)]">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DCE2EA]">
        <span className="font-stitch-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#64748B]">
          {material} Collection · {finish}
        </span>
        <button
          type="button"
          onClick={onBackToStack}
          className="inline-flex items-center gap-1 rounded-full border border-[#DCE2EA] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#3B475B] hover:text-[#202C3F] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>Back</span>
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl bg-[#F3F4F6] p-3 border border-[#DCE2EA]">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="aspect-[1.585/1] w-full rounded-lg object-cover"
          />
        ) : (
          <WalletCard material={material} finish={finish} />
        )}
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-3">
        <h3 className="font-stitch-display text-lg font-semibold tracking-tight text-[#202C3F]">
          {product.name}
        </h3>
        <span className="text-base font-semibold text-[#202C3F] shrink-0">
          {formatInr(price)}
        </span>
      </div>

      {product.description && (
        <p className="mt-2 text-xs leading-relaxed text-[#3B475B] line-clamp-3">
          {product.description}
        </p>
      )}

      <div className="mt-5 pt-4 border-t border-[#DCE2EA]">
        <button
          type="button"
          onClick={() =>
            navigate(
              `/studio/${product.id}?finish=${encodeURIComponent(finish)}&qty=1`,
            )
          }
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#202C3F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#151E2C] transition-colors cursor-pointer"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>Customize &amp; Buy Now</span>
        </button>
      </div>
    </div>
  );
}
