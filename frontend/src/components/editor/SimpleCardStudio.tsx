import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  RotateCw,
  Save,
  ArrowLeft,
  Check,
  ShieldCheck,
  ArrowRight,
  Eye,
  Maximize2,
  X,
} from 'lucide-react';
import { DesignAssistanceButton } from '../common/DesignAssistanceButton';
import { buildStudioDesignAssistanceMessage } from '../../utils/whatsappAssistance';
import { useEditorStore } from './useEditorStore';
import { InlineToast, formatInr } from '../user/UserPrimitives';
import { NfcCardArtwork } from '../cards/NfcCardArtwork';
import {
  type CardDesign,
  type CardFoilFinish,
  type VariantTheme,
  FOIL_ACCENT_HEX,
  STUDIO_CARD_FONTS,
  buildCardQrUrl,
  loadCardDesignDraft,
  normalizeLegacySimpleDraft,
  resolveVariantTheme,
  saveCardDesignDraft,
} from '../../types/cardDesign';

export type { VariantTheme };

export interface SimpleCardData {
  name: string;
  title: string;
  extra: string;
  surface: 'black' | 'white' | 'silver' | 'gold' | 'rose-gold';
  finish: CardFoilFinish;
  style: 'executive-minimal' | 'signature-identity';
  fontFamily: string;
  variantId?: string;
}

export const BUSINESS_CARD_FONTS = STUDIO_CARD_FONTS;

const FOIL_OPTIONS: Array<{ id: CardFoilFinish; label: string }> = [
  { id: 'gold', label: 'Gold' },
  { id: 'silver', label: 'Silver' },
  { id: 'dark', label: 'Obsidian' },
  { id: 'white', label: 'White' },
  { id: 'rose-gold', label: 'Rose Gold' },
];

const TEXT_COLOUR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Black', hex: '#111111' },
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Charcoal', hex: '#333333' },
  { label: 'Gold', hex: '#C6A15B' },
  { label: 'Silver', hex: '#A7A9AC' },
  { label: 'Navy', hex: '#172B4D' },
  { label: 'Maroon', hex: '#702D3A' },
  { label: 'Royal Blue', hex: '#2457C5' },
];

function parseHexLuminance(hex: string): number | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = parseHexLuminance(hexA);
  const l2 = parseHexLuminance(hexB);
  if (l1 === null || l2 === null) return 21;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

interface SimpleCardStudioProps {
  product?: any;
  selectedVariant?: any;
  initialQuantity?: number;
  onSwitchToAdvanced?: () => void;
}

export const SimpleCardStudio: React.FC<SimpleCardStudioProps> = ({
  product,
  selectedVariant,
  initialQuantity = 1,
  onSwitchToAdvanced,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlDraftId = searchParams.get('draftId') || '';

  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');

  const variantTheme: VariantTheme = useMemo(() => {
    const resolved = resolveVariantTheme({
      productId: product?.id,
      variantId: selectedVariant?.id,
      material: product?.material,
      surface: product?.colorName || selectedVariant?.name,
      themeConfig: product?.themeConfig || selectedVariant?.themeConfig,
    });
    if (resolved) return resolved;
    return resolveVariantTheme({ productId: 'prod_pvc_black' })!;
  }, [selectedVariant, product]);

  const [draftId, setDraftId] = useState<string>(urlDraftId);
  const [templateStyle, setTemplateStyle] = useState<'executive-minimal' | 'signature-identity'>('executive-minimal');
  const [selectedFont, setSelectedFont] = useState<string>(BUSINESS_CARD_FONTS[0].family);
  const [foilFinish, setFoilFinish] = useState<CardFoilFinish>(variantTheme.defaultFoil);
  const [textColor, setTextColor] = useState<string>('');
  const [name, setName] = useState('ALEX VANCE');
  const [title, setTitle] = useState('FOUNDER & MANAGING DIRECTOR');
  const [extra, setExtra] = useState('+91 98765 43210');

  const [fontFilter, setFontFilter] = useState<'all' | 'minimal' | 'classic'>('minimal');
  const [isUpperCase, setIsUpperCase] = useState<boolean>(true);
  const [trackingMode, setTrackingMode] = useState<'wide' | 'ultra' | 'normal'>('wide');

  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [nameError, setNameError] = useState<string>('');
  const [isMainCardVisible, setIsMainCardVisible] = useState(true);
  const [isPipMinimized, setIsPipMinimized] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const restoredRef = useRef<boolean>(false);
  useEffect(() => {
    if (!restoredRef.current) {
      setFoilFinish(variantTheme.defaultFoil);
    }
  }, [variantTheme.defaultFoil]);

  useEffect(() => {
    if (!product?.id && !urlDraftId) return;
    let restored: CardDesign | null = null;

    if (urlDraftId) {
      restored = loadCardDesignDraft(urlDraftId);
    }

    if (!restored && product?.id && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw =
          window.localStorage.getItem(`taptch_simple_card_draft_${product.id}`) ||
          window.localStorage.getItem('taptch_simple_card_draft');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (!parsed?.productId || parsed.productId === product.id) {
            restored = normalizeLegacySimpleDraft(parsed);
          }
        }
      } catch {
        // Ignore corrupt draft
      }
    }

    if (!restored) return;
    restoredRef.current = true;
    if (restored.id) setDraftId(restored.id);
    setName(restored.front.name);
    setTitle(restored.front.title);
    setExtra(restored.front.extra);
    setTemplateStyle(restored.front.template);
    setSelectedFont(restored.front.fontFamily);
    setIsUpperCase(restored.front.casing === 'uppercase');
    setTrackingMode(restored.front.spacing);
    setFoilFinish(restored.front.foil);
    setTextColor(restored.front.textColor || '');
  }, [product?.id, urlDraftId]);

  useEffect(() => {
    if (!stageRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsMainCardVisible(entry.isIntersecting);
      },
      { threshold: 0.15 },
    );
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  const hasProductVariants = Array.isArray(product?.variants) && product.variants.length > 0;
  const currentDesign: CardDesign = useMemo(
    () => ({
      id: draftId || undefined,
      productId: product?.id || variantTheme.id.replace(/^var_/, 'prod_'),
      variantId: hasProductVariants ? (selectedVariant?.id || product.variants[0]?.id || variantTheme.id) : (selectedVariant?.id || ''),
      material: (product?.material as any) || variantTheme.material,
      surface: variantTheme.surface,
      front: {
        template: templateStyle,
        fontFamily: selectedFont,
        casing: isUpperCase ? 'uppercase' : 'title',
        spacing: trackingMode,
        foil: foilFinish,
        textColor: textColor || undefined,
        name,
        title,
        extra,
      },
      back: {
        qr: {
          enabled: true,
          data: buildCardQrUrl(name),
          position: 'center',
          size: 168,
        },
        logo: {
          url: null,
          publicId: null,
          position: 'none',
          scale: 1,
        },
      },
    }),
    [
      draftId,
      product?.id,
      product?.material,
      selectedVariant?.id,
      variantTheme,
      templateStyle,
      selectedFont,
      isUpperCase,
      trackingMode,
      foilFinish,
      textColor,
      name,
      title,
      extra,
    ],
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    setTilt({
      x: -((y - centerY) / centerY) * 10,
      y: ((x - centerX) / centerX) * 12,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const completionPercentage = useMemo(() => {
    let score = 20;
    if (name.trim().length > 0) score += 30;
    if (title.trim().length > 0) score += 30;
    if (extra.trim().length > 0) score += 20;
    return Math.min(100, score);
  }, [name, title, extra]);

  const handleSaveDraft = (): string | null => {
    if (!product?.id) {
      setNameError('Selected product is missing. Please return to the catalog and select a card.');
      return null;
    }
    try {
      const saved = saveCardDesignDraft(currentDesign, draftId || undefined);
      setDraftId(saved.draftId);
      const store = useEditorStore.getState();
      store.loadSideConfigs('', '', '');
      store.setPreviews('', '');
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
      return saved.draftId;
    } catch (e) {
      console.warn('Failed to save card draft', e);
      setNameError('Unable to save your card design. Please try again.');
      return null;
    }
  };

  const handleReset = () => {
    setName('ALEX VANCE');
    setTitle('FOUNDER & MANAGING DIRECTOR');
    setExtra('+91 98765 43210');
    setTemplateStyle('executive-minimal');
    setSelectedFont(BUSINESS_CARD_FONTS[0].family);
    setFoilFinish(variantTheme.defaultFoil);
    setTextColor('');
    setIsUpperCase(true);
    setTrackingMode('wide');
    setActiveSide('front');
    setNameError('');
  };

  const handleOrderNow = () => {
    if (!product?.id || product?.isActive === false) {
      setNameError('Selected NFC card product is unavailable. Please return to the catalog.');
      return;
    }
    if (!name.trim()) {
      setNameError('Please enter your cardholder name to proceed');
      return;
    }
    setNameError('');
    const savedDraftId = handleSaveDraft();
    if (!savedDraftId) return;

    const queryParams = new URLSearchParams({
      productId: currentDesign.productId,
      draftId: savedDraftId,
    });
    if (currentDesign.variantId) queryParams.set('variantId', currentDesign.variantId);
    if (initialQuantity > 1) queryParams.set('quantity', String(initialQuantity));
    navigate(`/checkout?${queryParams.toString()}`);
  };

  const handleBackNavigation = () => {
    const historyIdx =
      typeof window !== 'undefined' && typeof window.history.state?.idx === 'number'
        ? window.history.state.idx
        : 0;
    if (historyIdx > 0) {
      navigate(-1);
      return;
    }
    if (product?.slug) {
      navigate(`/shop/${encodeURIComponent(product.slug)}`);
      return;
    }
    navigate('/shop');
  };

  return (
    <div className="min-h-dvh bg-[#f3f4f5] text-[#191c1d] flex flex-col select-none antialiased">
      <header className="h-16 bg-[#f8f9fa]/90 backdrop-blur-xl border-b border-[#e1e3e4] px-[clamp(16px,4vw,32px)] lg:px-12 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackNavigation}
            className="w-10 h-10 rounded-full text-[#191c1d] hover:bg-[#edeeef] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title="Back"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-medium text-[#5f5e61] truncate">Studio</span>
        </div>

        <h1 className="text-sm sm:text-base font-medium text-[#000000] tracking-[-0.01em] text-center truncate px-2">
          Card customization
        </h1>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] text-xs font-medium transition-colors active:scale-95 cursor-pointer"
          >
            {isSaved ? <Check className="w-3.5 h-3.5 text-[#1F7A4D]" /> : <Save className="w-3.5 h-3.5 text-[#5f5e61]" />}
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          {/* {onSwitchToAdvanced && (
            <button
              type="button"
              onClick={onSwitchToAdvanced}
              className="hidden lg:inline-flex text-xs text-[#5f5e61] hover:text-[#000000] underline underline-offset-4 cursor-pointer"
              title="Open Full Vector Canvas"
            >
              Advanced Studio
            </button>
          )} */}
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-[clamp(16px,4vw,32px)] lg:px-12 py-6 sm:py-10 pb-28 lg:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <section className="lg:col-span-7 min-w-0 flex flex-col items-center lg:sticky lg:top-24">
          <div className="inline-flex p-1 bg-[#e7e8e9] rounded-full mb-6">
            <button
              type="button"
              onClick={() => setActiveSide('front')}
              className={`min-h-[36px] px-5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${activeSide === 'front'
                ? 'bg-[#000000] text-[#ffffff]'
                : 'text-[#5f5e61] hover:text-[#000000]'
                }`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => setActiveSide('back')}
              className={`min-h-[36px] px-5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${activeSide === 'back'
                ? 'bg-[#000000] text-[#ffffff]'
                : 'text-[#5f5e61] hover:text-[#000000]'
                }`}
            >
              Back
            </button>
          </div>

          <div
            ref={stageRef}
            className="w-full max-w-[500px] py-4 flex flex-col items-center justify-center"
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onTouchEnd={() => setTilt({ x: 0, y: 0 })}
          >
            <div ref={cardRef} className="w-full">
              <NfcCardArtwork
                side={activeSide}
                design={currentDesign}
                variant={variantTheme}
                size="full"
                tilt={tilt}
                allowFlip={true}
                onFlip={setActiveSide}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
            className="mt-4 min-h-[40px] px-5 py-2 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#5f5e61]" />
            <span>{activeSide === 'front' ? 'Flip to back' : 'Flip to front'}</span>
          </button>

          <div className="w-full max-w-md mt-6 pt-4 border-t border-[#e1e3e4]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#5f5e61]">Customization</span>
              <span className="text-[#000000] font-mono font-medium">{completionPercentage}%</span>
            </div>
            <div className="w-full bg-[#e1e3e4] rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-[#000000] h-1.5 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 min-w-0 flex flex-col divide-y divide-[#e1e3e4] pb-24 lg:pb-0">
          <div className="pb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-8 h-8 rounded-full shrink-0 ring-1 ring-black/15"
                style={{ backgroundColor: variantTheme.background }}
              />
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-[#000000] truncate">
                  {selectedVariant?.name || product?.name || variantTheme.label}
                </h2>
                <p className="text-xs text-[#5f5e61] truncate">
                  {product?.name || 'NFC Smart Card'} &middot; {formatInr(selectedVariant?.price || product?.basePrice || 1499)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(product?.slug ? `/shop/${encodeURIComponent(product.slug)}` : '/shop')}
              className="text-xs font-medium text-[#000000] hover:underline underline-offset-4 shrink-0 cursor-pointer"
            >
              Change
            </button>
          </div>

          <div className="py-6 space-y-5">
            <div>
              <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] block mb-1">
                01 · Template
              </span>
              <h3 className="text-base font-medium text-[#000000]">Layout</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTemplateStyle('executive-minimal')}
                aria-label="Executive Minimal"
                aria-pressed={templateStyle === 'executive-minimal'}
                className="group text-left cursor-pointer focus:outline-none"
              >
                <div
                  className={`relative aspect-[1.6/1] w-full rounded-xl p-3 flex flex-col justify-between transition-all ${templateStyle === 'executive-minimal'
                    ? 'bg-[#ffffff] ring-2 ring-[#111111]'
                    : 'bg-[#f2f1ee] hover:bg-[#e9e8e4]'
                    }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full border-2 ${templateStyle === 'executive-minimal' ? 'border-[#111111]' : 'border-[#9c9b97]'
                      }`}
                  />
                  <div className="flex flex-col gap-1.5">
                    <div
                      className={`h-[2.5px] w-3/4 rounded-full ${templateStyle === 'executive-minimal' ? 'bg-[#111111]' : 'bg-[#9c9b97]'
                        }`}
                    />
                    <div
                      className={`h-[2.5px] w-1/2 rounded-full ${templateStyle === 'executive-minimal' ? 'bg-[#111111]/80' : 'bg-[#b5b4b0]'
                        }`}
                    />
                  </div>
                </div>
                <span className="mt-1.5 block text-[11px] font-medium text-[#202C3F]">Executive Minimal</span>
              </button>

              <button
                type="button"
                onClick={() => setTemplateStyle('signature-identity')}
                aria-label="Signature Identity"
                aria-pressed={templateStyle === 'signature-identity'}
                className="group text-left cursor-pointer focus:outline-none"
              >
                <div
                  className={`relative aspect-[1.6/1] w-full rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 transition-all ${templateStyle === 'signature-identity'
                    ? 'bg-[#ffffff] ring-2 ring-[#111111]'
                    : 'bg-[#f2f1ee] hover:bg-[#e9e8e4]'
                    }`}
                >
                  <div
                    className={`h-[2.5px] w-2/3 rounded-full ${templateStyle === 'signature-identity' ? 'bg-[#111111]' : 'bg-[#9c9b97]'
                      }`}
                  />
                  <div
                    className={`h-[2px] w-1/4 rounded-full ${templateStyle === 'signature-identity' ? 'bg-[#111111]/50' : 'bg-[#c5c4c0]'
                      }`}
                  />
                  <div
                    className={`h-[2.5px] w-1/2 rounded-full ${templateStyle === 'signature-identity' ? 'bg-[#111111]/80' : 'bg-[#b5b4b0]'
                      }`}
                  />
                </div>
                <span className="mt-1.5 block text-[11px] font-medium text-[#202C3F]">Signature Identity</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61]">
                  02 · Typography
                </span>
                <div className="flex items-center gap-1 p-0.5 bg-[#e7e8e9] rounded-full">
                  {(['minimal', 'classic', 'all'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFontFilter(tab)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize transition-colors cursor-pointer ${fontFilter === tab
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                {BUSINESS_CARD_FONTS.filter((font) =>
                  fontFilter === 'all' ? true : font.tag === fontFilter,
                ).map((font) => {
                  const isSelected = selectedFont === font.family;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => setSelectedFont(font.family)}
                      className={`px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer min-w-0 ${isSelected
                        ? 'bg-[#ffffff] ring-1 ring-[#000000]'
                        : 'bg-[#e7e8e9]/70 hover:bg-[#e7e8e9]'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-[#000000] truncate">{font.name}</span>
                        {isSelected && <Check className="w-3 h-3 text-[#000000] shrink-0" />}
                      </div>
                      <div
                        style={{ fontFamily: font.family }}
                        className={`text-[11px] mt-0.5 text-[#5f5e61] truncate ${isUpperCase ? 'uppercase' : 'normal-case'
                          }`}
                      >
                        {name || 'ALEX VANCE'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#5f5e61]">Casing:</span>
                  <div className="inline-flex p-0.5 bg-[#e7e8e9] rounded-full">
                    <button
                      type="button"
                      onClick={() => setIsUpperCase(true)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${isUpperCase
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      ALL CAPS
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsUpperCase(false)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${!isUpperCase
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      Title case
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#5f5e61]">Spacing:</span>
                  <div className="inline-flex p-0.5 bg-[#e7e8e9] rounded-full">
                    <button
                      type="button"
                      onClick={() => setTrackingMode('normal')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${trackingMode === 'normal'
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      Tight
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrackingMode('wide')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${trackingMode === 'wide'
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      Minimal wide
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrackingMode('ultra')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${trackingMode === 'ultra'
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      Ultra
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3">
                <span className="text-[11px] text-[#5f5e61] mr-1">Detail finish:</span>
                {FOIL_OPTIONS.map((opt) => {
                  const active = foilFinish === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFoilFinish(opt.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${active
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'bg-[#e7e8e9]/70 text-[#5f5e61] hover:text-[#000000]'
                        }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full ring-1 ring-black/20 shrink-0"
                        style={{ backgroundColor: FOIL_ACCENT_HEX[opt.id] }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="py-6 space-y-3 border-b border-[#e1e3e4]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61]">
                03 · Text Colour
              </span>
              {textColor && (
                <button
                  type="button"
                  onClick={() => setTextColor('')}
                  className="text-[11px] font-medium text-[#5f5e61] hover:text-[#202C3F] underline underline-offset-2 cursor-pointer"
                >
                  Reset to Default
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {TEXT_COLOUR_PRESETS.map((preset) => {
                const effective = (textColor || variantTheme.primaryText).toUpperCase();
                const isSelected = effective === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={`${preset.label} (${preset.hex})`}
                    aria-label={`${preset.label} ${preset.hex}`}
                    aria-pressed={isSelected}
                    onClick={() => setTextColor(preset.hex)}
                    className={`w-7 h-7 rounded-full border transition-transform cursor-pointer flex items-center justify-center ${isSelected
                      ? 'ring-2 ring-[#202C3F] ring-offset-2 scale-105 border-[#202C3F]/40'
                      : 'border-black/20 hover:scale-105'
                      }`}
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && (
                      <Check
                        className={`w-3.5 h-3.5 ${preset.hex.toUpperCase() === '#FFFFFF' || preset.hex.toUpperCase() === '#A7A9AC'
                          ? 'text-[#111111]'
                          : 'text-white'
                          }`}
                      />
                    )}
                  </button>
                );
              })}

              <label
                className="inline-flex items-center gap-2 rounded-full border border-[#e1e3e4] bg-white px-2.5 py-1 text-[11px] font-mono text-[#191c1d] cursor-pointer hover:border-[#202C3F]"
                title="Pick custom HEX colour"
              >
                <input
                  type="color"
                  aria-label="Custom text colour picker"
                  value={(textColor || variantTheme.primaryText).slice(0, 7)}
                  onChange={(e) => setTextColor(e.target.value.toUpperCase())}
                  className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                />
                <span>{(textColor || variantTheme.primaryText).toUpperCase()}</span>
              </label>
            </div>

            {getContrastRatio(textColor || variantTheme.primaryText, variantTheme.background) < 3 && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Low contrast against this card surface — text may be harder to read.
              </p>
            )}
          </div>

          <div className="py-6 space-y-4">
            <div>
              <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] block mb-1">
                04 · Cardholder
              </span>
              <h3 className="text-base font-medium text-[#000000]">Laser debossed details</h3>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#191c1d]">
                    Your name <span className="text-[#ba1a1a]">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-[#5f5e61]">{name.length}/40</span>
                </div>
                <input
                  type="text"
                  maxLength={40}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="e.g. ALEX VANCE"
                  className={`w-full px-4 py-3 rounded-xl border ${nameError ? 'border-[#ba1a1a] ring-1 ring-[#ba1a1a]/25' : 'border-[#c7c6ca]'
                    } bg-[#ffffff] text-[#000000] text-base sm:text-sm font-medium focus:outline-none focus:border-[#000000] transition-all ${isUpperCase ? 'uppercase' : 'normal-case'
                    }`}
                />
                {nameError && (
                  <p className="text-xs text-[#ba1a1a] font-medium mt-1.5">{nameError}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#191c1d]">Job title or company</label>
                  <span className="text-[11px] font-mono text-[#5f5e61]">{title.length}/48</span>
                </div>
                <input
                  type="text"
                  maxLength={48}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. FOUNDER & MANAGING DIRECTOR"
                  className={`w-full px-4 py-3 rounded-xl border border-[#c7c6ca] bg-[#ffffff] text-[#000000] text-base sm:text-sm font-medium focus:outline-none focus:border-[#000000] transition-all ${isUpperCase ? 'uppercase' : 'normal-case'
                    }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#191c1d]">Extra line (optional)</label>
                  <span className="text-[11px] font-mono text-[#5f5e61]">{extra.length}/35</span>
                </div>
                <input
                  type="text"
                  maxLength={35}
                  value={extra}
                  onChange={(e) => setExtra(e.target.value)}
                  placeholder="e.g. +91 98765 43210 or company.com"
                  className="w-full px-4 py-3 rounded-xl border border-[#c7c6ca] bg-[#ffffff] text-[#000000] text-base sm:text-sm font-medium focus:outline-none focus:border-[#000000] transition-all"
                />
              </div>
            </div>
          </div>

          <div className="pt-6 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[48px] px-5 py-3 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors active:scale-95 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#5f5e61]" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={handleOrderNow}
                className="hidden lg:flex flex-1 min-h-[48px] py-3 px-6 rounded-full bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] text-sm font-medium transition-all active:scale-[0.99] items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue to checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <DesignAssistanceButton
              message={buildStudioDesignAssistanceMessage({
                productName: product?.name,
                variantName: selectedVariant?.name,
                templateName:
                  templateStyle === 'signature-identity'
                    ? 'Signature Identity'
                    : 'Executive Minimal',
              })}
              className="w-full"
            />

            <div className="flex items-center justify-center gap-1.5 text-xs text-[#5f5e61] text-center pt-1">
              <ShieldCheck className="w-4 h-4 text-[#000000] shrink-0" />

            </div>
          </div>
        </section>
      </main>

      <div
        className={`fixed top-16 right-3 sm:right-6 z-40 transition-all duration-300 ease-out lg:hidden ${!isMainCardVisible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}
      >
        {isPipMinimized ? (
          <button
            type="button"
            onClick={() => setIsPipMinimized(false)}
            className="px-3 py-1.5 rounded-full bg-[#000000]/95 text-[#ffffff] text-[11px] font-medium shadow-xl flex items-center gap-1.5 backdrop-blur-md active:scale-95 transition-all"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Show Card</span>
          </button>
        ) : (
          <div className="bg-[#ffffff]/95 backdrop-blur-md p-1.5 rounded-2xl shadow-2xl border border-[#e1e3e4] flex flex-col items-center">
            <div className="w-full flex items-center justify-between px-1 pb-1 mb-0.5 text-[10px] font-medium text-[#5f5e61]">
              <span className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-[#000000]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#000000] animate-pulse" />
                Live Card
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
                  className="p-1 rounded-md hover:bg-[#edeeef] text-[#191c1d] transition-colors"
                  title="Flip Card"
                  aria-label="Flip Card"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="p-1 rounded-md hover:bg-[#edeeef] text-[#191c1d] transition-colors"
                  title="Scroll to Main Card"
                  aria-label="Scroll to Main Card"
                >
                  <Maximize2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPipMinimized(true)}
                  className="p-1 rounded-md hover:bg-[#edeeef] text-[#5f5e61] transition-colors"
                  title="Minimize Preview"
                  aria-label="Minimize Preview"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="w-36">
              <NfcCardArtwork
                side={activeSide}
                design={currentDesign}
                variant={variantTheme}
                size="full"
                enable3D={false}
                allowFlip={true}
                onFlip={setActiveSide}
              />
            </div>
          </div>
        )}
      </div>

      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#f8f9fa]/95 backdrop-blur-md border-t border-[#e1e3e4] px-[clamp(16px,4vw,32px)] pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
          className="min-h-[44px] px-3.5 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-xs font-medium text-[#000000] flex items-center gap-1.5 transition-colors active:scale-95 shrink-0 cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5 text-[#5f5e61]" />
          <span>{activeSide === 'front' ? 'Flip' : 'Front'}</span>
        </button>

        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="min-h-[44px] px-3.5 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-xs font-medium text-[#000000] flex items-center gap-1.5 transition-colors active:scale-95 shrink-0 cursor-pointer"
          title="Scroll up to Card"
        >
          <Eye className="w-3.5 h-3.5 text-[#5f5e61]" />
          <span>Top</span>
        </button>

        <button
          type="button"
          onClick={handleOrderNow}
          className="flex-1 min-h-[44px] py-2.5 px-5 rounded-full bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] text-sm font-medium transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>Continue to checkout</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <InlineToast visible={isSaved} message="Design draft saved" />
    </div>
  );
};
