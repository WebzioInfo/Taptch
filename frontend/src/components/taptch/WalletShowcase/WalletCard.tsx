import { motion } from 'framer-motion';
import { Wifi } from 'lucide-react';
import { brandConfig } from '../../../config/brand';
import {
  getSlotFinishClass,
  getSlotMaterialLabel,
  isLightSlotFinish,
} from './walletTypes';

interface WalletCardProps {
  material: 'PVC' | 'Metal';
  finish: string;
  layoutId?: string;
  compact?: boolean;
}

export function WalletCard({
  material,
  finish,
  layoutId,
  compact = false,
}: WalletCardProps) {
  const isLight = isLightSlotFinish(material, finish);

  return (
    <motion.div
      layoutId={layoutId}
      transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }}
      className={`${getSlotFinishClass(material, finish)} w-full aspect-[1.585/1] rounded-[10px] ${
        compact ? 'px-3 py-2' : 'px-4 py-3.5'
      } flex flex-col justify-between border ${
        isLight ? 'border-[#DCE2EA]' : 'border-[#3B475B]'
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`font-stitch-display ${
            compact ? 'text-[12px]' : 'text-[16px]'
          } font-semibold tracking-tight`}
        >
          {brandConfig.name.toUpperCase()}
        </span>
        <Wifi
          className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} rotate-90 shrink-0 ${
            isLight ? 'text-[#202936]' : 'text-[#A4AFC2]'
          }`}
          aria-hidden="true"
        />
      </div>

      <div className="flex items-end justify-between">
        <span
          className={`font-stitch-mono ${
            compact ? 'text-[9px]' : 'text-[10px]'
          } uppercase tracking-wider ${isLight ? 'text-[#657082]' : 'text-[#A4AFC2]'}`}
        >
          {getSlotMaterialLabel(material, finish)}
        </span>
        <span
          className={`font-stitch-mono ${compact ? 'text-[9px]' : 'text-[10px]'} ${
            isLight ? 'text-[#657082]' : 'text-[#A4AFC2]'
          }`}
        >
          NFC
        </span>
      </div>
    </motion.div>
  );
}
