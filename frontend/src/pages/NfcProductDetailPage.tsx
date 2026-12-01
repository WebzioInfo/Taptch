import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { savePendingPurchaseIntent } from '../hooks/usePurchaseJourney';
import { CardPreview } from '../components/cards/CardPreview';
import { defaultBrandConfig } from '../config/brand';
import {
  formatInr,
  StatusDot,
  Stepper,
  UserModal,
} from '../components/user/UserPrimitives';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Maximize2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Truck,
  Wifi,
} from 'lucide-react';

export interface ProductVariant {
  id: string;
  productId?: string;
  name: string;
  color: string;
  finish: string;
  price: number;
  sku?: string | null;
  imageUrl?: string | null;
  themeConfig?: {
    background: string;
    primaryText: string;
    secondaryText: string;
    accent: string;
    borderColor: string;
    qrColor: string;
  } | null;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  basePrice: number;
  discountPrice?: number | null;
  canvasWidth?: number;
  canvasHeight?: number;
  safeZone?: number;
  bleedZone?: number;
  supportedSides?: string;
  mockupType?: string;
  imageUrl?: string | null;
  isActive?: boolean;
  category?: string;
  material?: 'pvc' | 'metal' | 'wood' | 'matte';
  inStock?: boolean;
  features?: string[];
  specifications?: Record<string, string>;
  variants?: ProductVariant[];
}

interface GallerySlide {
  id: string;
  label: string;
  type: 'front' | 'back' | 'hardware';
}

const GALLERY_SLIDES: GallerySlide[] = [
  { id: 'front', label: 'Front', type: 'front' },
  { id: 'back', label: 'Back', type: 'back' },
  { id: 'hardware', label: 'Finish & chip', type: 'hardware' },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose your NFC card',
    description: 'Select your preferred finish, baseline material, and core dimensions.',
  },
  {
    step: '02',
    title: 'Customize its design',
    description: 'Place logos, custom editorial typography, or dynamic QR code backups.',
  },
  {
    step: '03',
    title: 'Place your order',
    description: 'Checkout with end-to-end encrypted dispatch and express Pan-India shipping.',
  },
  {
    step: '04',
    title: 'Set up your digital profile',
    description: 'Configure phone numbers, socials, portfolios, and vCard data via dashboard.',
  },
  {
    step: '05',
    title: 'Attach profile to card',
    description: 'Activate with a single contactless tap on your phone upon arrival.',
  },
];

function ProductDetailLoadingSkeleton() {
  return (
    <div className="bg-[#f3f4f5] text-[#191c1d] min-h-dvh">
      <div className="max-w-[1440px] mx-auto px-[clamp(16px,4vw,32px)] lg:px-20 pt-8 pb-24">
        <div className="flex items-center gap-2 mb-10">
          <div className="w-24 h-3.5 bg-[#e7e8e9] rounded-full animate-pulse" />
          <div className="w-2 h-2 rounded-full bg-[#e1e3e4]" />
          <div className="w-40 h-3.5 bg-[#edeeef] rounded-full animate-pulse" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 min-w-0 flex flex-col items-center lg:items-start">
            <div className="w-full max-w-[540px] aspect-[1.586/1] rounded-[14px] bg-[#e7e8e9] animate-pulse shadow-[0_24px_48px_-12px_rgba(12,12,13,0.08)]" />
            <div className="flex items-center gap-4 mt-6">
              <div className="w-20 h-10 rounded-full bg-[#e7e8e9] animate-pulse" />
              <div className="w-20 h-10 rounded-full bg-[#edeeef] animate-pulse" />
              <div className="w-24 h-10 rounded-full bg-[#edeeef] animate-pulse" />
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 space-y-5">
            <div className="flex items-center justify-between">
              <div className="w-28 h-3 bg-[#e1e3e4] rounded-full animate-pulse" />
              <div className="w-16 h-3 bg-[#e7e8e9] rounded-full animate-pulse" />
            </div>
            <div className="w-4/5 h-10 bg-[#e7e8e9] rounded-xl animate-pulse" />
            <div className="space-y-2">
              <div className="w-full h-4 bg-[#edeeef] rounded-full animate-pulse" />
              <div className="w-4/5 h-4 bg-[#edeeef] rounded-full animate-pulse" />
            </div>
            <div className="w-32 h-9 bg-[#e7e8e9] rounded-xl animate-pulse" />
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <div className="w-full sm:w-32 h-12 rounded-full bg-[#edeeef] animate-pulse" />
              <div className="w-full sm:flex-1 h-12 rounded-full bg-[#e7e8e9] animate-pulse" />
            </div>
            <div className="space-y-4 pt-6 border-t border-[#e1e3e4]">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="flex items-center justify-between py-1">
                  <div className="w-44 h-3.5 bg-[#edeeef] rounded-full animate-pulse" />
                  <div className="w-16 h-3.5 bg-[#e7e8e9] rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NfcProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const {
    data: product,
    isLoading,
    isError,
  } = useQuery<ProductDetail>({
    queryKey: ['public', 'product', slug],
    queryFn: () => ApiClient.get<ProductDetail>(`/api/v1/products/${encodeURIComponent(slug || '')}`),
    enabled: Boolean(slug),
    retry: false,
  });

  const { data: allProducts = [] } = useQuery<ProductDetail[]>({
    queryKey: ['public', 'products'],
    queryFn: () => ApiClient.get<ProductDetail[]>('/api/v1/products'),
  });

  const { data: productTemplates = [] } = useQuery<any[]>({
    queryKey: ['public', 'card-templates', product?.id],
    queryFn: () =>
      ApiClient.get<any[]>(`/api/v1/products/${encodeURIComponent(product?.id || '')}/templates`),
    enabled: Boolean(product?.id),
  });

  const variants = useMemo(() => product?.variants || [], [product]);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [isZoomOpen, setIsZoomOpen] = useState<boolean>(false);
  const [notifyConfirmed, setNotifyConfirmed] = useState<boolean>(false);

  useEffect(() => {
    if (variants.length > 0) {
      setSelectedVariantId((prev) =>
        variants.some((v) => v.id === prev) ? prev : variants[0].id,
      );
    } else {
      setSelectedVariantId('');
    }
    setActiveSlideIndex(0);
    setQuantity(1);
    setNotifyConfirmed(false);
  }, [product?.id, variants]);

  const activeVariant = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) || variants[0] || null,
    [variants, selectedVariantId],
  );

  const currentPrice = useMemo(() => {
    if (activeVariant?.price) return activeVariant.price;
    if (product?.discountPrice != null) return product.discountPrice;
    return product?.basePrice ?? 1499;
  }, [activeVariant, product]);

  const originalPrice = useMemo(() => {
    if (!product) return null;
    if (activeVariant?.price && product.basePrice > activeVariant.price) {
      return product.basePrice;
    }
    if (product.discountPrice != null && product.basePrice > product.discountPrice) {
      return product.basePrice;
    }
    return null;
  }, [activeVariant, product]);

  const discountPercentage = useMemo(() => {
    if (!originalPrice || originalPrice <= currentPrice) return null;
    return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
  }, [originalPrice, currentPrice]);

  const previewTemplate = productTemplates[0];
  const isAvailable = product?.inStock !== false && product?.isActive !== false;

  const relatedProducts = useMemo(() => {
    if (!product) return [];
  const pool = allProducts.filter((p) => p.id !== product.id);
  return (!isAvailable ? pool.filter((p) => p.inStock !== false) : pool).slice(0, 3);
}, [allProducts, product, isAvailable]);

const handleDesignYourCard = () => {
  if (!product || !isAvailable) return;
  savePendingPurchaseIntent({
    selectedProductId: product.id,
    selectedVariantId: activeVariant?.id || null,
    selectedCardTemplateId: previewTemplate?.id || null,
    quantity,
    source: 'product_detail',
  });

  const params = new URLSearchParams();
  if (activeVariant?.id) params.set('variantId', activeVariant.id);
  if (quantity > 1) params.set('qty', String(quantity));
  const qs = params.toString();
  navigate(`/studio/${encodeURIComponent(product.id)}${qs ? `?${qs}` : ''}`);
};

const handlePrevSlide = () => {
  setActiveSlideIndex((prev) => (prev === 0 ? GALLERY_SLIDES.length - 1 : prev - 1));
};

const handleNextSlide = () => {
  setActiveSlideIndex((prev) => (prev === GALLERY_SLIDES.length - 1 ? 0 : prev + 1));
};

if (isLoading) {
  return <ProductDetailLoadingSkeleton />;
}

if (isError || !product) {
  return (
          <div className="min-h-[70dvh] flex items-center justify-center bg-[#f3f4f5] px-[clamp(16px,4vw,32px)] py-20">
            <div className="max-w-md w-full text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#e7e8e9] text-[#000000] flex items-center justify-center mx-auto">
                <CreditCard className="w-5 h-5" />
              </div>
                <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#000000]">
                  NFC product not found
                </h1>
                  <p className="text-sm text-[#5f5e61] leading-relaxed">
                    The NFC card you are looking for does not exist or is no longer available in our catalog.
                  </p>
                  <div className="pt-2">
                      <Link
                        to="/nfc-cards"
                        className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Browse all NFC cards</span>
                      </Link>
                  </div>
                </div>
            </div>
            );
  }

            const activeSlide = GALLERY_SLIDES[activeSlideIndex];
            const materialLabel = (product.material || 'PVC').toUpperCase();
            const colorLabel = activeVariant?.name || 'Standard';

            const featuresList =
    product.features && product.features.length > 0
            ? product.features
            : [
            'Instant NFC contactless sharing (NTAG213)',
            'Dynamic QR code backup on card',
            'Compatible with iOS and Android, no app required',
            'Customizable front and back custom print',
            'Water-resistant, durable ISO CR80 card body',
            ];

            const specRows: Array<{ label: string; value: string }> = [
            {label: 'Dimensions', value: product.specifications?.dimensions || '85.6 × 53.98 mm (ISO/IEC 7810 ID-1)' },
            {
            label: 'Canvas resolution',
            value:
            product.specifications?.canvasResolution ||
            `${product.canvasWidth || 1050} × ${product.canvasHeight || 600} px`,
    },
            {label: 'Print coverage', value: product.specifications?.printSides || 'Front & back custom print' },
            {label: 'NFC microchip', value: product.specifications?.nfcChip || 'NXP NTAG213 (13.56 MHz)' },
            {
              label: 'Compatibility',
            value: product.specifications?.compatibility || 'iPhone (XS and newer) & NFC Android',
    },
            {
            label: 'Material & finish',
            value: activeVariant
            ? `${materialLabel} — ${activeVariant.name} (${activeVariant.finish})`
            : materialLabel,
    },
            ];

  const renderSlideVisual = (slide: GallerySlide, enlarged = false) => {
    const theme = activeVariant?.themeConfig || {
            background: activeVariant?.color || '#111113',
            primaryText:
            (activeVariant?.color || '').toUpperCase() === '#FFFFFF' ||
            (activeVariant?.color || '').toUpperCase() === '#FAF8F5' ||
            (activeVariant?.color || '').toUpperCase() === '#C0C0C0' ||
            (activeVariant?.color || '').toUpperCase() === '#D4AF37'
            ? '#0C0C0D'
            : '#FFFFFF',
            secondaryText: '#71717A',
            accent: '#D4AF37',
            borderColor: '#27272A',
            qrColor: '#0C0C0D',
    };
            const variantImage = activeVariant?.imageUrl || product.imageUrl;

            if (slide.type === 'front' && variantImage) {
      return (
            <div
              className={`w-full aspect-[1.586/1] rounded-[14px] overflow-hidden shadow-[0_20px_40px_-15px_rgba(12,12,13,0.14),0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-300 ${
                enlarged ? 'max-w-2xl mx-auto' : ''
              }`}
              style={{ backgroundColor: theme.background }}
            >
          <img
            src={variantImage}
            alt={`${product.name} — ${colorLabel}`}
            className="w-full h-full object-cover"
          />
          </div>
          );
    }

    if (slide.type === 'hardware') {
      const isLight =
          theme.background.toUpperCase() === '#FFFFFF' ||
          theme.background.toUpperCase() === '#FAF8F5' ||
          theme.background.toUpperCase() === '#C0C0C0';
          return (
          <div
            className={`w-full aspect-[1.586/1] rounded-[14px] p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-[0_20px_40px_-15px_rgba(12,12,13,0.14),0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-300 ${
              enlarged ? 'max-w-2xl mx-auto' : ''
            }`}
            style={{
              backgroundColor: theme.background,
              color: isLight ? '#0C0C0D' : '#FFFFFF',
            }}
          >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-7 rounded-[4px] bg-black/10 flex items-center justify-center">
                <Wifi className="w-4 h-4 rotate-90 opacity-70" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.2em] opacity-65 font-medium">
                NTAG213 Certified
              </span>
            </div>
            <span className="text-base font-medium tracking-tight lowercase">
              {defaultBrandConfig.name.toLowerCase()}.
            </span>
          </div>

          <div className="my-auto">
            <p className="text-[11px] uppercase tracking-[0.18em] opacity-60 mb-1">
              Material &amp; Finish
            </p>
            <p className="text-lg sm:text-xl font-medium tracking-tight wrap-anywhere">
              {materialLabel} · {colorLabel}
            </p>
          </div>

          <div className="flex items-end justify-between text-[11px] opacity-65">
            <span className="font-mono">85.60 × 53.98 MM · ISO 7810</span>
            <span>{activeVariant?.finish || 'Matte'}</span>
          </div>
        </div>
      );
    }

    return (
        <div className={enlarged ? 'max-w-2xl mx-auto w-full' : 'w-full'}>
          <CardPreview
            frontJson={previewTemplate?.frontJson}
            backJson={previewTemplate?.backJson}
            side={slide.type === 'back' ? 'back' : 'front'}
            className="w-full rounded-[14px] shadow-[0_20px_40px_-15px_rgba(12,12,13,0.14),0_1px_3px_rgba(0,0,0,0.04)]"
          />
        </div>
        );
  };

        return (
            <div className="bg-[#f3f4f5] text-[#191c1d]">
              <div className="max-w-[1440px] mx-auto px-[clamp(16px,4vw,32px)] lg:px-20 pb-24">
                {/* Breadcrumb */}
                  <nav aria-label="Breadcrumb" className="py-6 sm:py-8">
                    <ol className="flex flex-wrap items-center gap-2 text-sm text-[#5f5e61]">
                      <li>
                        <Link to="/nfc-cards" className="hover:text-[#000000] transition-colors">
                          NFC Cards
                        </Link>
                      </li>
                      <li aria-hidden="true" className="text-[#c7c6ca] select-none">
                        /
                      </li>
                      <li aria-current="page" className="text-[#191c1d] font-medium wrap-anywhere">
                        {product.name}
                      </li>
                    </ol>
                  </nav>

                        {/* Two-Column Product Hero (Flat, Borderless) */}
                        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pb-16">
                          {/* Left Column: Card Visualizer */}
                          <div className="lg:col-span-7 min-w-0 flex flex-col items-center lg:items-start pt-1">
                            <div className="relative w-full max-w-[540px] flex items-center justify-center">
                              <button
                                type="button"
                                onClick={handlePrevSlide}
                                aria-label="Previous card view"
                                className="absolute left-2 sm:left-3 z-20 w-10 h-10 rounded-full bg-[#edeeef]/90 hover:bg-[#e1e3e4] flex items-center justify-center text-[#191c1d] transition-transform active:scale-95 shadow-sm cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>

                                <div className="w-full">{renderSlideVisual(activeSlide)}</div>

                              <button
                                type="button"
                                onClick={handleNextSlide}
                                aria-label="Next card view"
                                className="absolute right-2 sm:right-3 z-20 w-10 h-10 rounded-full bg-[#edeeef]/90 hover:bg-[#e1e3e4] flex items-center justify-center text-[#191c1d] transition-transform active:scale-95 shadow-sm cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setIsZoomOpen(true)}
                                aria-label="Zoom card preview"
                                className="absolute bottom-3 right-3 z-20 w-10 h-10 rounded-full bg-[#ffffff]/90 hover:bg-[#ffffff] flex items-center justify-center text-[#000000] shadow-sm transition-colors cursor-pointer"
                              >
                                <Maximize2 className="w-4 h-4" />
                              </button>
                            </div>

                              {/* Slide Switcher Tabs */}
                              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mt-5">
                                {GALLERY_SLIDES.map((slide, idx) => {
                                  const isActive = idx === activeSlideIndex;
                                  return (
                                    <button
                                      key={slide.id}
                                      type="button"
                                      onClick={() => setActiveSlideIndex(idx)}
                                      className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${isActive
                                          ? 'bg-[#000000] text-[#ffffff]'
                                          : 'bg-[#e7e8e9] text-[#5f5e61] hover:text-[#000000]'
                                        }`}
                                    >
                                      {slide.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                                {/* Right Column: Typographic & Order Assembly */}
                                <div className="lg:col-span-5 min-w-0 flex flex-col">
                                  <div className="flex items-center justify-between gap-3 mb-3">
                                    <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] font-medium">
                                      {product.category || `${materialLabel} NFC Cards`}
                                    </span>
                                    <StatusDot
                                      tone={isAvailable ? 'green' : 'red'}
                                      label={isAvailable ? 'In stock' : 'Out of stock'}
                                    />
                                  </div>

                                        <h1 className="text-[32px] sm:text-[42px] font-medium tracking-[-0.025em] leading-[1.12] text-[#000000] mb-4 wrap-anywhere">
                                          {product.name}
                                        </h1>

                                        <p className="text-base text-[#5f5e61] leading-relaxed mb-6 wrap-anywhere">
                                          {product.description}
                                        </p>

                                        {/* Price Cluster */}
                                        <div className="mb-6">
                                          <div className="flex flex-wrap items-baseline gap-3">
                                            <span className="text-[32px] font-medium tracking-[-0.02em] text-[#000000] tabular-nums">
                                              {formatInr(currentPrice)}
                                            </span>
                                            {originalPrice && (
                                                <span className="text-base text-[#858384] line-through tabular-nums">
                                                  {formatInr(originalPrice)}
                                                </span>
                )}
                                                {discountPercentage && (
                  <span className="text-xs font-medium text-[#1F7A4D]">
                    Save {discountPercentage}%
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5f5e61] mt-1">
                18% GST at checkout &middot; Free shipping on orders ₹2,000+ (₹99 standard)
              </p>
            </div>

                                                  {/* Material & Variant Selection */}
                                                  <div className="mb-6 space-y-3">
                                                    <p className="text-xs text-[#5f5e61]">
                                                      Material: <span className="text-[#000000] font-medium">{materialLabel}</span>
                                                      <span className="mx-2 text-[#c7c6ca]">&middot;</span>
                                                      Color: <span className="text-[#000000] font-medium">{colorLabel}</span>
                                                    </p>

                                                    {variants.length > 0 && (
                                                      <div className="flex flex-wrap items-center gap-2">
                                                        {variants.map((variant) => {
                                                          const selected = variant.id === activeVariant?.id;
                                                          return (
                                                            <button
                                                              key={variant.id}
                                                              type="button"
                                                              onClick={() => setSelectedVariantId(variant.id)}
                                                              className={`min-h-[44px] inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${selected
                                                                  ? 'bg-[#000000] text-[#ffffff]'
                                                                  : 'bg-[#e7e8e9] text-[#191c1d] hover:bg-[#e1e3e4]'
                                                                }`}
                                                            >
                                                              <span
                                                                className="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/15"
                                                                style={{ backgroundColor: variant.color || '#111113' }}
                                                              />
                                                              <span>{variant.name}</span>
                                                            </button>
                                                          );
                                                        })}
                                                      </div>
                                                    )}
                                                  </div>

                                                      {/* Action Area: In Stock vs Out of Stock */}
                                                      {isAvailable ? (
                                                        <div className="mb-8 space-y-3">
                                                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                                            <Stepper
                                                              value={quantity}
                                                              min={1}
                                                              max={50}
                                                              onChange={setQuantity}
                                                              ariaLabel="Card quantity"
                                                            />
                                                            <button
                                                              type="button"
                                                              onClick={handleDesignYourCard}
                                                              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] active:scale-[0.99] transition-all cursor-pointer"
                                                            >
                                                              <span>Design this card</span>
                                                              <ArrowRight className="w-4 h-4" />
                                                            </button>
                                                          </div>
                                                          <p className="text-xs text-[#5f5e61]">
                                                            No account needed to design. Sign in only when you&apos;re ready to order.
                                                          </p>
                                                        </div>
                                                    ) : (
                                                    <div className="mb-8 space-y-3 pt-2">
                                                      <p className="text-sm text-[#5f5e61]">
                                                        Currently out of stock. Join the restock alert list or choose an in-stock card below.
                                                      </p>
                                                      {notifyConfirmed ? (
                                                        <p className="text-sm font-medium text-[#1F7A4D] flex items-center gap-2">
                                                          <Check className="w-4 h-4 shrink-0" />
                                                          <span>Priority placement confirmed. We&apos;ll notify you when restocked.</span>
                                                        </p>
                                                      ) : (
                                                        <div className="flex flex-wrap items-center gap-3">
                                                          <button
                                                            type="button"
                                                            disabled
                                                            className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#e1e3e4] text-[#5f5e61] text-sm font-medium cursor-not-allowed"
                                                          >
                                                            Out of stock
                                                          </button>
                                                          <button
                                                            type="button"
                                                            onClick={() => setNotifyConfirmed(true)}
                                                            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors cursor-pointer"
                                                          >
                                                            <span>Notify me</span>
                                                            <ArrowRight className="w-4 h-4" />
                                                          </button>
                                                        </div>
                                                      )}
                                                    </div>
            )}

                                                        {/* Key Features (Hairline, Borderless) */}
                                                        <div className="pt-6 border-t border-[#e1e3e4]">
                                                          <h2 className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] font-medium mb-4">
                                                            Key features
                                                          </h2>
                                                                <ul className="space-y-3">
                                                                  {featuresList.map((feat, idx) => (
                                                                    <li key={idx} className="flex items-start gap-3 text-sm text-[#191c1d]">
                                                                      <Check className="w-4 h-4 text-[#000000] shrink-0 mt-0.5" strokeWidth={2} />
                                                                      <span className="wrap-anywhere">{feat}</span>
                                                                    </li>
                                                                  ))}
                                                                </ul>
                                                              </div>

                                                                {/* Tactile Fact Triplets */}
                                                                <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-[#e1e3e4]">
                                                                  <div className="min-w-0">
                                                                    <Smartphone className="w-5 h-5 text-[#000000] mb-2" strokeWidth={1.6} />
                                                                    <p className="text-xs font-medium text-[#000000]">No app needed</p>
                                                                    <p className="text-[11px] text-[#5f5e61] mt-0.5">iOS &amp; Android</p>
                                                                  </div>
                                                                    <div className="min-w-0">
                                                                      <Truck className="w-5 h-5 text-[#000000] mb-2" strokeWidth={1.6} />
                                                                      <p className="text-xs font-medium text-[#000000]">Pan-India delivery</p>
                                                                      <p className="text-[11px] text-[#5f5e61] mt-0.5">2–4 business days</p>
                                                                    </div>
                                                                      <div className="min-w-0">
                                                                        <QrCode className="w-5 h-5 text-[#000000] mb-2" strokeWidth={1.6} />
                                                                        <p className="text-xs font-medium text-[#000000]">QR backup</p>
                                                                        <p className="text-[11px] text-[#5f5e61] mt-0.5">Always readable</p>
                                                                      </div>
                                                                    </div>
                                                                  </div>
                                                              </section>

        {/* Technical Specifications Matrix (Borderless Hairline Rows) */}
        <section className="py-16 border-t border-[#e1e3e4] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 min-w-0">
            <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] font-medium block mb-2">
              Specifications
            </span>
            <h2 className="text-2xl sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000] leading-tight">
              Product specifications
            </h2>
          </div>
          <div className="lg:col-span-8 min-w-0 divide-y divide-[#e1e3e4]">
            {specRows.map((row) => (
              <div
                key={row.label}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-6"
              >
                <span className="text-sm text-[#5f5e61] shrink-0">{row.label}</span>
                <span className="text-sm font-medium text-[#000000] sm:text-right wrap-anywhere">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Why Choose This Card */}
        <section className="py-16 border-t border-[#e1e3e4] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 min-w-0">
            <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] font-medium block mb-2">
              Architecture
            </span>
            <h2 className="text-2xl sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000] leading-tight">
              Why choose this card
            </h2>
          </div>
          <div className="lg:col-span-8 min-w-0 space-y-6">
            <p className="text-base text-[#191c1d] leading-relaxed">
              Designed for instantaneous professional introductions with zero friction. Each card holds an enterprise-grade contactless transmitter calibrated for fast tap recognition on modern smartphones.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#000000] mb-1">Editable anytime</p>
                <p className="text-sm text-[#5f5e61] leading-relaxed">
                  Update your digital profile details, links, and contact info without ever reprinting your physical card.
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#000000] mb-1">Post-purchase setup</p>
                <p className="text-sm text-[#5f5e61] leading-relaxed">
                  Design and order your card first, then link your digital profile once your order is confirmed.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works (5-Step Horizontal Progression) */}
        <section className="py-16 border-t border-[#e1e3e4]">
          <div className="mb-10">
            <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] font-medium block mb-2">
              Workflow
            </span>
            <h2 className="text-2xl sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000]">
              How it works
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="min-w-0">
                <span className="font-mono text-xs text-[#5f5e61] block mb-3">{item.step}</span>
                <h3 className="text-base font-medium text-[#000000] mb-2">{item.title}</h3>
                <p className="text-sm text-[#5f5e61] leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Related Cards */}
        {relatedProducts.length > 0 && (
          <section className="py-16 border-t border-[#e1e3e4]">
            <div className="flex items-end justify-between gap-4 mb-10">
              <div className="min-w-0">
                <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] font-medium block mb-2">
                  Hardware alternatives
                </span>
                <h2 className="text-2xl sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000]">
                  Related cards
                </h2>
              </div>
              <Link
                to="/nfc-cards"
                className="text-sm font-medium text-[#000000] hover:opacity-70 transition-opacity shrink-0 inline-flex items-center gap-1"
              >
                <span>View all</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {relatedProducts.map((rel) => {
                const relVariant = rel.variants?.[0];
                const relPrice = relVariant?.price ?? rel.discountPrice ?? rel.basePrice ?? 1499;
                const relBg = relVariant?.color || (rel.material === 'metal' ? '#18181b' : '#ffffff');
                const relIsLight =
                  relBg.toUpperCase() === '#FFFFFF' ||
                  relBg.toUpperCase() === '#FAF8F5' ||
                  relBg.toUpperCase() === '#C0C0C0';

                return (
                  <Link
                    key={rel.id}
                    to={`/nfc-cards/${encodeURIComponent(rel.slug)}`}
                    className="group block min-w-0"
                  >
                    <div
                      className="w-full aspect-[1.586/1] rounded-[14px] p-6 flex flex-col justify-between mb-4 shadow-[0_16px_32px_-8px_rgba(12,12,13,0.10)] group-hover:-translate-y-1 transition-transform duration-200 overflow-hidden"
                      style={{
                        backgroundColor: relBg,
                        color: relIsLight ? '#0C0C0D' : '#FFFFFF',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <Wifi className="w-4 h-4 rotate-90 opacity-65" />
                        <span className="text-sm font-medium lowercase tracking-tight">
                          {defaultBrandConfig.name.toLowerCase()}.
                        </span>
                      </div>
                      <div className="flex items-end justify-between text-[11px] opacity-70">
                        <span className="uppercase tracking-[0.14em]">
                          {(rel.material || 'PVC').toUpperCase()}
                        </span>
                        <span>{relVariant?.name || 'Standard'}</span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-base font-medium text-[#000000] group-hover:underline underline-offset-4 wrap-anywhere">
                        {rel.name}
                      </h3>
                      <span className="text-sm font-medium text-[#000000] shrink-0 tabular-nums">
                        {formatInr(relPrice)}
                      </span>
                    </div>
                    <p className="text-xs text-[#5f5e61] mt-1 inline-flex items-center gap-1">
                      <span>Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Trust Footer Strip */}
        <section className="pt-8 border-t border-[#e1e3e4] flex flex-wrap items-center justify-between gap-4 text-xs text-[#5f5e61]">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#000000]" />
            <span>Lifetime NFC chip warranty</span>
          </span>
          <span>Zero recurring subscription required for basic tap sharing</span>
        </section>
      </div>

      {/* Enlarged Preview Modal */}
      <UserModal
        open={isZoomOpen}
        onClose={() => setIsZoomOpen(false)}
        title={product.name}
        subtitle={`${materialLabel} · ${colorLabel}`}
        maxWidthClass="md:max-w-[680px]"
      >
        <div className="py-2">{renderSlideVisual(activeSlide, true)}</div>
      </UserModal>
    </div>
  );
}
