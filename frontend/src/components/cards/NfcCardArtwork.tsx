import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { RefreshCw } from 'lucide-react';
import {
  type CardDesign,
  type VariantTheme,
  FOIL_ACCENT_HEX,
  buildCardQrUrl,
  resolveVariantTheme,
} from '../../types/cardDesign';
import { defaultBrandConfig } from '../../config/brand';
import { ProceduralCard3D, isWebGLSupported } from './ProceduralCard3D';

class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export type CardArtworkSize = 'xs' | 'sm' | 'md' | 'lg' | 'full';

const SIZE_WIDTH_MAP: Record<CardArtworkSize, number | undefined> = {
  xs: 64,
  sm: 180,
  md: 360,
  lg: 500,
  full: undefined,
};

const DEFAULT_SCALE_MAP: Record<CardArtworkSize, number> = {
  xs: 64 / 1050,
  sm: 180 / 1050,
  md: 360 / 1050,
  lg: 500 / 1050,
  full: 440 / 1050,
};

function extractFontName(fontFamily: string): string {
  const match = fontFamily.match(/['"]([^'"]+)['"]/);
  return match ? match[1] : fontFamily.split(',')[0].trim();
}

export interface NfcCardArtworkProps {
  side?: 'front' | 'back';
  design: CardDesign;
  variant?: VariantTheme | null;
  size?: CardArtworkSize;
  className?: string;
  allowFlip?: boolean;
  showFlipHint?: boolean;
  onFlip?: (nextSide: 'front' | 'back') => void;
  tilt?: { x: number; y: number };
  waitForFonts?: boolean;
  enable3D?: boolean;
}

export const NfcCardArtwork: React.FC<NfcCardArtworkProps> = ({
  side = 'front',
  design,
  variant,
  size = 'full',
  className = '',
  allowFlip = false,
  showFlipHint = false,
  onFlip,
  tilt,
  waitForFonts = true,
  enable3D,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [fontReady, setFontReady] = useState<boolean>(() => {
    if (!waitForFonts) return true;
    if (typeof document === 'undefined' || !('fonts' in document)) return true;
    return false;
  });

  const resolvedTheme = useMemo(() => {
    if (variant) return variant;
    return resolveVariantTheme({
      productId: design.productId,
      variantId: design.variantId,
      material: design.material,
      surface: design.surface,
    });
  }, [variant, design.productId, design.variantId, design.material, design.surface]);

  // Measure container width to scale the fixed 1050x600 canvas cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setMeasuredWidth(w);
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Wait for the design's font family before first paint
  useEffect(() => {
    if (!waitForFonts || typeof document === 'undefined' || !('fonts' in document)) {
      setFontReady(true);
      return;
    }
    let cancelled = false;
    const fontName = extractFontName(design.front.fontFamily);
    const timeoutId = window.setTimeout(() => {
      if (!cancelled) setFontReady(true);
    }, 1500);

    Promise.all([
      document.fonts.load(`500 48px "${fontName}"`),
      document.fonts.load(`400 24px "${fontName}"`),
    ])
      .then(() => {
        if (!cancelled) setFontReady(true);
      })
      .catch(() => {
        if (!cancelled) setFontReady(true);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [design.front.fontFamily, waitForFonts]);

  // Generate QR code matching Studio back-side appearance
  const qrPayload = design.back.qr.data || buildCardQrUrl(design.front.name);
  const qrDarkColor = resolvedTheme?.qrColor || resolvedTheme?.primaryText || '#111827';

  useEffect(() => {
    if (!design.back.qr.enabled || !resolvedTheme) return;
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 280,
      margin: 1,
      color: {
        dark: qrDarkColor,
        light: '#00000000',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [design.back.qr.enabled, qrPayload, qrDarkColor, resolvedTheme]);

  if (!resolvedTheme) {
    return (
      <div
        className={`aspect-[1.586/1] rounded-[14px] bg-[#edeeef] flex items-center justify-center p-4 text-center text-xs text-[#5f5e61] ${className}`}
      >
        Variant unavailable
      </div>
    );
  }

  const fixedWidth = SIZE_WIDTH_MAP[size];
  const scale = measuredWidth ? measuredWidth / 1050 : DEFAULT_SCALE_MAP[size];
  const isFlipped = side === 'back';

  const accentColor =
    design.front.foil === resolvedTheme.defaultFoil
      ? resolvedTheme.accent
      : FOIL_ACCENT_HEX[design.front.foil] || resolvedTheme.accent;

  const isUpper = design.front.casing === 'uppercase';
  const trackingClass =
    design.front.spacing === 'ultra'
      ? 'tracking-[0.24em]'
      : design.front.spacing === 'wide'
        ? 'tracking-[0.16em]'
        : 'tracking-[0.06em]';

  const nameLen = design.front.name.trim().length;
  const nameFontSize = nameLen > 30 ? 32 : nameLen > 22 ? 38 : nameLen > 14 ? 44 : 50;
  const titleLen = design.front.title.trim().length;
  const titleFontSize = titleLen > 35 ? 20 : titleLen > 24 ? 22 : 24;

  const primaryTextColor = design.front.textColor || resolvedTheme.primaryText;
  const secondaryTextColor = design.front.textColor || resolvedTheme.secondaryText;

  const isSignature = design.front.template === 'signature-identity';
  const brandWord = `${defaultBrandConfig.name.toLowerCase()}.`;

  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: resolvedTheme.background,
    border: `3px solid ${resolvedTheme.borderColor}`,
    boxShadow: '0 24px 56px -18px rgba(0, 0, 0, 0.28)',
  };

  const handleClick = () => {
    if (!allowFlip) return;
    onFlip?.(isFlipped ? 'front' : 'back');
  };

  const shouldUse3D =
    (enable3D ?? (size === 'full' || size === 'lg')) && isWebGLSupported();

  const fallback2DMarkup = (
    <div
      style={{
        width: '1050px',
        height: '662px',
        transformOrigin: 'top left',
        transform: `scale(${scale})`,
      }}
      className="absolute top-0 left-0"
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          transformOrigin: 'center center',
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt?.x ?? 0}deg) rotateY(${(tilt?.y ?? 0) + (isFlipped ? 180 : 0)}deg)`,
          transition: 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative"
      >
        {/* ================= FRONT FACE (1050x662) ================= */}
        <div
          style={{
            ...cardSurfaceStyle,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
          className="absolute inset-0 rounded-[44px] p-[58px] flex flex-col justify-between overflow-hidden"
        >
          {isSignature && (
            <div
              className="absolute inset-[28px] rounded-[30px] pointer-events-none"
              style={{ border: `2px solid ${resolvedTheme.borderColor}` }}
            />
          )}

          {/* Top Row: Contactless Wave Icon */}
          <div className="relative z-10 flex items-center justify-end">
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10" />
              <path d="M8 5a10.5 10.5 0 0 1 3 7 10.5 10.5 0 0 1-3 7" />
              <path d="M4 8a5.5 5.5 0 0 1 2 4 5.5 5.5 0 0 1-2 4" />
            </svg>
          </div>

          {/* Center: Identity Typography */}
          <div
            className={`relative z-10 my-auto ${isSignature ? 'text-center' : 'text-left pl-[16px]'}`}
          >
            {isSignature && (
              <div
                className="w-[84px] h-[4px] mb-[24px] mx-auto"
                style={{ backgroundColor: accentColor }}
              />
            )}

            <h2
              style={{
                color: primaryTextColor,
                fontFamily: design.front.fontFamily,
                fontSize: `${nameFontSize}px`,
                lineHeight: 1.15,
                textTransform: isUpper ? 'uppercase' : 'none',
              }}
              className={`font-medium ${trackingClass} max-w-full break-words`}
            >
              {design.front.name || 'YOUR NAME'}
            </h2>

            {design.front.title && (
              <p
                style={{
                  color: secondaryTextColor,
                  fontFamily: design.front.fontFamily,
                  fontSize: `${titleFontSize}px`,
                  textTransform: isUpper ? 'uppercase' : 'none',
                }}
                className={`mt-[16px] font-normal ${trackingClass} max-w-full break-words`}
              >
                {design.front.title}
              </p>
            )}

            {design.front.extra && (
              <p
                style={{
                  color: secondaryTextColor,
                  fontFamily: design.front.fontFamily,
                  fontSize: '21px',
                  letterSpacing: '0.12em',
                }}
                className="mt-[14px] font-light font-mono max-w-full break-words"
              >
                {design.front.extra}
              </p>
            )}
          </div>

          <div className="h-[44px] pointer-events-none" />
        </div>

        {/* ================= BACK FACE (1050x662) ================= */}
        <div
          style={{
            ...cardSurfaceStyle,
            transform: 'rotateY(180deg)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
          className="absolute inset-0 rounded-[44px] p-[58px] flex flex-col justify-between items-center text-center overflow-hidden"
        >
          {/* Back Top: Contactless Wave Icon */}
          <div className="relative z-10 w-full flex items-center justify-between">
            {design.back.logo.url && design.back.logo.position === 'top-left' ? (
              <img
                src={design.back.logo.url}
                alt="Card Logo"
                className="h-[44px] object-contain"
              />
            ) : (
              <span />
            )}
            <div className="opacity-80">
              <svg
                width="42"
                height="42"
                viewBox="0 0 24 24"
                fill="none"
                stroke={accentColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10" />
                <path d="M8 5a10.5 10.5 0 0 1 3 7 10.5 10.5 0 0 1-3 7" />
                <path d="M4 8a5.5 5.5 0 0 1 2 4 5.5 5.5 0 0 1-2 4" />
              </svg>
            </div>
          </div>

          {/* Back Center: Dynamic QR Code */}
          <div className="relative z-10 flex flex-col items-center justify-center my-auto">
            {design.back.qr.enabled && (
              <div
                className="p-[18px] rounded-[28px]"
                style={{
                  backgroundColor:
                    resolvedTheme.surface === 'white'
                      ? 'rgba(17, 24, 39, 0.04)'
                      : 'rgba(255, 255, 255, 0.08)',
                  border: `2px solid ${resolvedTheme.borderColor}`,
                }}
              >
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Profile QR Code"
                    style={{ width: '216px', height: '216px' }}
                    className="object-contain block"
                  />
                ) : (
                  <div
                    style={{ width: '216px', height: '216px', color: resolvedTheme.secondaryText }}
                    className="flex items-center justify-center text-[22px] font-mono opacity-60"
                  >
                    QR
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Back Bottom: Subtle brand mark */}
          <div className="relative z-10 w-full flex items-center justify-center h-[36px]">
            <span
              style={{ color: secondaryTextColor }}
              className="text-[24px] font-medium tracking-[-0.03em] lowercase opacity-65"
            >
              {brandWord}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      style={{
        aspectRatio: '1.586 / 1',
        ...(fixedWidth ? { width: `${fixedWidth}px` } : { width: '100%' }),
        perspective: '1200px',
      }}
      className={`relative select-none ${allowFlip ? 'cursor-pointer group' : ''} ${className}`}
      role={allowFlip ? 'button' : 'img'}
      aria-label={`${resolvedTheme.label} — ${side}`}
      title={allowFlip ? 'Click to flip card' : resolvedTheme.label}
    >
      {!fontReady ? (
        <div
          className="w-full h-full rounded-[14px] animate-pulse"
          style={{ backgroundColor: resolvedTheme.background, opacity: 0.25 }}
          aria-busy="true"
        />
      ) : shouldUse3D ? (
        <WebGLErrorBoundary fallback={fallback2DMarkup}>
          <ProceduralCard3D
            side={side}
            design={design}
            theme={resolvedTheme}
            qrDataUrl={qrDataUrl}
            tilt={tilt}
          />
        </WebGLErrorBoundary>
      ) : (
        fallback2DMarkup
      )}

      {allowFlip && showFlipHint && fontReady && (
        <div className="absolute bottom-2.5 right-2.5 bg-black/65 backdrop-blur-md px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[10px] text-white/95 opacity-90 group-hover:opacity-100 transition-opacity pointer-events-none">
          <RefreshCw className="w-2.5 h-2.5" />
          <span>Flip to {isFlipped ? 'front' : 'back'}</span>
        </div>
      )}
    </div>
  );
};
