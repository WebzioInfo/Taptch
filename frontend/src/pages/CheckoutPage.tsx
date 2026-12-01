/**
 * CheckoutPage - Premium Light & Orange NFC Smart Card Checkout Experience
 * 
 * Features:
 * - 4-Step Progressive Wizard:
 *   Step 1: Choose NFC Smart Card (Material selection, realistic live preview, quantity, collapsible tech specs)
 *   Step 2: Link Digital Profile (Select live profile OR free concierge assistance)
 *   Step 3: Delivery Address (Saved address card, address picker modal, multi-row responsive form)
 *   Step 4: Review & Payment (Shipping summary, UPI / Cards / COD payment methods, dynamic pricing breakdown)
 * - Navigation:
 *   Desktop: Stepper progress indicator, sticky order summary card, and inline navigation CTAs
 *   Mobile: Compact horizontal stepper, mobile-first single column, expandable summary drawer, sticky bottom action bar
 * - Light + Orange Design System:
 *   Background #F8F9FA, pure white surface cards, TAPTCH safety orange (#000000) primary accents & buttons with white text,
 *   subtle light grey borders (#E5E7EB), soft orange selected states (#FFF8F3 / border #000000), minimal natural shadows.
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CreditCard,
  QrCode,
  Truck,
  Check,
  AlertCircle,
  Loader2,
  PackageCheck,
  MapPin,
  Lock,
  ArrowRight,
  ShoppingBag,
  Edit3,
  Plus,
  Home,
  Briefcase,
  X,
  Wallet,
  Smartphone,
  Layers,
  User,
  Users,
  Building2,
  Ticket,
} from 'lucide-react';
import { ApiClient } from '../services/api';
import { useSession } from '../lib/auth/client';
import { defaultBrandConfig } from '../config/brand';
import { useEditorStore } from '../components/editor/useEditorStore';
import { BrandLogo } from '../components/brand';
import { openRazorpayStandardCheckout } from '../lib/razorpay-checkout';
import {
  PaymentProcessingOverlay,
  type PaymentUiState,
} from '../components/checkout/PaymentProcessingOverlay';
import { AddressForm, type AddressFormValues } from '../components/address/AddressForm';
import { SavedAddressesList } from '../components/address/SavedAddressesList';
import type { SavedAddress } from '../types/address';
import { renderSideToPreview } from '../utils/canvasRenderer';
import { CardPreview } from '../components/cards/CardPreview';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { useCardDesign } from '../hooks/useCardDesign';
import { UserModal, SkeletonLines } from '../components/user/UserPrimitives';
import {
  getCardPricing,
  type CardMaterial,
} from '../config/pricing';

type CheckoutStep = 1 | 2 | 3;

const STEPS = [
  { id: 1, label: 'Card' },
  { id: 2, label: 'Delivery' },
  { id: 3, label: 'Payment' },
];

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: sessionData, isPending: isSessionPending } = useSession();

  // Route-level authentication guard: guests cannot enter /checkout directly
  useEffect(() => {
    if (!isSessionPending && !sessionData?.user) {
      const returnUrl =
        typeof window !== 'undefined'
          ? window.location.pathname + window.location.search
          : '/checkout';
      navigate(`/login?redirect=${encodeURIComponent(returnUrl)}`, { replace: true });
    }
  }, [isSessionPending, sessionData?.user, navigate]);

  // Wizard state
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(1);
  const [maxStepReached, setMaxStepReached] = useState<CheckoutStep>(1);

  // Mobile expandable summary state
  const [isMobileSummaryOpen, setIsMobileSummaryOpen] = useState<boolean>(false);

  // Global & API Error Banners
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [errorReferenceId, setErrorReferenceId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // Idempotency Key: preserved per checkout attempt to prevent duplicate orders
  const idempotencyKeyRef = useRef<string>(`idem_${Math.random().toString(36).substring(2, 12)}_${Date.now()}`);

  // Local storage draft backup for page refresh resilience
  const [localDraft] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('taptch_checkout_design_draft');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const urlDraftId = searchParams.get('draftId');
  const {
    design: cardDesign,
    variantTheme: resolvedDesignTheme,
    isLoading: isCardDesignLoading,
    error: cardDesignError,
  } = useCardDesign({ draftId: urlDraftId, searchParams });

  // Query parameters (prefer explicit URL productId, then loaded design productId, then matching draft — never guess a fallback product)
  const urlProductId = searchParams.get('productId');
  const urlVariantId = searchParams.get('variantId') || undefined;
  const queryDesignId = searchParams.get('designId');
  const queryQuantity = Number(searchParams.get('quantity') || '1');
  const queryJourneyId = searchParams.get('journeyId');

  // Backend Design Fetching: if a designId exists and is not 'draft', query backend
  const { data: fetchedDesign, isLoading: isDesignLoading } = useQuery<any>({
    queryKey: ['design', queryDesignId],
    queryFn: async () => {
      if (!queryDesignId || queryDesignId === 'draft') return null;
      return ApiClient.get<any>(`/api/v1/designs/${queryDesignId}`);
    },
    enabled: Boolean(queryDesignId && queryDesignId !== 'draft'),
    staleTime: 5 * 60 * 1000,
  });

  const resolvedProductId = urlProductId || cardDesign?.productId || fetchedDesign?.productId || localDraft?.productId || '';
  const activeDraft = localDraft && localDraft.productId && localDraft.productId === resolvedProductId ? localDraft : null;

  const doesDesignMatchProduct = (designObj: any, product: any, fallbackId: string): boolean => {
    if (!designObj?.productId) return false;
    if (designObj.productId === fallbackId) return true;
    if (product && (designObj.productId === product.id || designObj.productId === product.slug)) {
      return true;
    }
    return false;
  };

  // In-memory Canvas Editor store state (active when navigating directly from editor)
  const storeFrontJson = useEditorStore((state) => state.frontJson);
  const storeBackJson = useEditorStore((state) => state.backJson);
  const storeFrontPreview = useEditorStore((state) => state.frontPreview);
  const storeBackPreview = useEditorStore((state) => state.backPreview);

  // Consolidated JSON states (only apply canvas JSON when not using a SimpleCardStudio draft)
  const isSimpleStudioDraft = Boolean(activeDraft?.simpleCard || searchParams.get('name'));
  const effectiveFrontJson = useMemo(() => {
    if (isSimpleStudioDraft && !fetchedDesign?.frontCanvasJson) return '';
    return storeFrontJson || fetchedDesign?.frontCanvasJson || activeDraft?.frontCanvasJson || '';
  }, [isSimpleStudioDraft, storeFrontJson, fetchedDesign, activeDraft]);

  const effectiveBackJson = useMemo(() => {
    if (isSimpleStudioDraft && !fetchedDesign?.backCanvasJson) return '';
    return storeBackJson || fetchedDesign?.backCanvasJson || activeDraft?.backCanvasJson || '';
  }, [isSimpleStudioDraft, storeBackJson, fetchedDesign, activeDraft]);

  // Headless rendering fallback state if previews need to be computed on-the-fly
  const [renderedFrontPreview, setRenderedFrontPreview] = useState<string>('');
  const [renderedBackPreview, setRenderedBackPreview] = useState<string>('');
  const [isRenderingArtwork, setIsRenderingArtwork] = useState<boolean>(false);

  // Consolidated Preview image URLs
  const effectiveFrontPreview = useMemo(() => {
    return storeFrontPreview || fetchedDesign?.previewUrl || activeDraft?.previewUrl || renderedFrontPreview || '';
  }, [storeFrontPreview, fetchedDesign, activeDraft, renderedFrontPreview]);

  const effectiveBackPreview = useMemo(() => {
    return storeBackPreview || fetchedDesign?.backPreviewUrl || activeDraft?.backPreviewUrl || renderedBackPreview || '';
  }, [storeBackPreview, fetchedDesign, activeDraft, renderedBackPreview]);

  // On-the-fly fallback headless render if preview URLs are missing but JSON exists
  useEffect(() => {
    let isCancelled = false;
    async function generateMissingPreviews() {
      if (effectiveFrontJson && !effectiveFrontPreview && !renderedFrontPreview) {
        setIsRenderingArtwork(true);
        const p = await renderSideToPreview(effectiveFrontJson);
        if (!isCancelled && p) setRenderedFrontPreview(p);
      }
      if (effectiveBackJson && !effectiveBackPreview && !renderedBackPreview) {
        setIsRenderingArtwork(true);
        const p = await renderSideToPreview(effectiveBackJson);
        if (!isCancelled && p) setRenderedBackPreview(p);
      }
      if (!isCancelled) setIsRenderingArtwork(false);
    }
    generateMissingPreviews();
    return () => {
      isCancelled = true;
    };
  }, [effectiveFrontJson, effectiveBackJson, effectiveFrontPreview, effectiveBackPreview, renderedFrontPreview, renderedBackPreview]);

  // Freezable design snapshot for order submission
  const studioDesignSnapshot = useMemo(() => {
    if (!effectiveFrontJson && !effectiveBackJson && !effectiveFrontPreview && !effectiveBackPreview) return null;
    return {
      frontCanvasJson: effectiveFrontJson,
      backCanvasJson: effectiveBackJson,
      previewUrl: effectiveFrontPreview,
      backPreviewUrl: effectiveBackPreview,
      previewFrontUrl: effectiveFrontPreview,
      previewBackUrl: effectiveBackPreview,
      capturedAt: new Date().toISOString(),
    };
  }, [effectiveFrontJson, effectiveBackJson, effectiveFrontPreview, effectiveBackPreview]);

  // Derive initial material from query params or stored simpleCard draft
  const initialMaterial = useMemo<'pvc' | 'matte' | 'metal' | 'wood'>(() => {
    const mat = searchParams.get('material');
    if (mat === 'metal' || mat === 'wood' || mat === 'pvc' || mat === 'matte') return mat as any;
    const prod = (searchParams.get('productId') || '').toLowerCase();
    const surf = (searchParams.get('surface') || '').toLowerCase();
    if (prod.includes('metal') || surf === 'metal') return 'metal';
    if (prod.includes('bamboo') || prod.includes('wood') || surf === 'bamboo' || surf === 'wood') return 'wood';
    if (prod.includes('matte') || surf === 'matte') return 'matte';
    if (localDraft?.material === 'metal' || localDraft?.simpleCard?.product?.material === 'metal') return 'metal';
    if (localDraft?.material === 'wood' || localDraft?.simpleCard?.product?.material === 'wood') return 'wood';
    if (localDraft?.material === 'matte') return 'matte';
    return 'pvc';
  }, [searchParams, localDraft]);

  const [quantity, setQuantity] = useState<number>(
    Number.isFinite(queryQuantity) && queryQuantity >= 1 ? Math.floor(queryQuantity) : 1,
  );
  const [showTechSpecs, setShowTechSpecs] = useState<boolean>(false);
  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');

  const {
    data: selectedCatalogProduct,
    isLoading: isProductLoading,
    isError: isProductError,
    refetch: refetchProduct,
  } = useQuery<any>({
    queryKey: ['public', 'product', resolvedProductId],
    queryFn: () => ApiClient.get<any>(`/api/v1/products/${encodeURIComponent(resolvedProductId)}`),
    enabled: Boolean(resolvedProductId),
    retry: false,
  });

  // Card material is strictly locked to the already-selected product (never re-selected in checkout)
  const cardMaterial: CardMaterial = useMemo(() => {
    const prodMat = selectedCatalogProduct?.material;
    if (prodMat === 'metal' || prodMat === 'pvc' || prodMat === 'matte' || prodMat === 'wood') {
      return prodMat;
    }
    return initialMaterial as CardMaterial;
  }, [selectedCatalogProduct?.material, initialMaterial]);

  // Pricing: Centralized calculation (Backend product/variant price -> Material fallback)
  const pricingBreakdown = useMemo(() => {
    return getCardPricing(cardMaterial);
  }, [cardMaterial]);

  const requestedVariantId = useMemo(() => {
    const variants = Array.isArray(selectedCatalogProduct?.variants) ? selectedCatalogProduct.variants : [];
    // No-variant product: treat the product itself as the single purchasable unit; reset any stale variantId
    if (selectedCatalogProduct && variants.length === 0) {
      return undefined;
    }
    if (urlVariantId) return urlVariantId;
    const isValidVariantForProduct = (vId?: string | null) =>
      Boolean(vId && (!selectedCatalogProduct || variants.some((v: any) => v.id === vId)));
    if (cardDesign?.variantId && doesDesignMatchProduct(cardDesign, selectedCatalogProduct, resolvedProductId)) {
      return isValidVariantForProduct(cardDesign.variantId) ? cardDesign.variantId : undefined;
    }
    if (fetchedDesign?.variantId && doesDesignMatchProduct(fetchedDesign, selectedCatalogProduct, resolvedProductId)) {
      return isValidVariantForProduct(fetchedDesign.variantId) ? fetchedDesign.variantId : undefined;
    }
    if (activeDraft?.variantId && doesDesignMatchProduct(activeDraft, selectedCatalogProduct, resolvedProductId)) {
      return isValidVariantForProduct(activeDraft.variantId) ? activeDraft.variantId : undefined;
    }
    return undefined;
  }, [urlVariantId, cardDesign, fetchedDesign, activeDraft, selectedCatalogProduct, resolvedProductId]);

  const matchedCatalogVariant = useMemo(() => {
    const variants = Array.isArray(selectedCatalogProduct?.variants) ? selectedCatalogProduct.variants : [];
    if (variants.length === 0) return null;
    if (requestedVariantId) {
      return (
        variants.find(
          (v: any) =>
            v.id === requestedVariantId &&
            (!v.productId || v.productId === selectedCatalogProduct?.id),
        ) || null
      );
    }
    return variants.find((v: any) => v.isActive !== false && v.stockStatus !== 'OUT_OF_STOCK') || variants[0] || null;
  }, [selectedCatalogProduct, requestedVariantId]);

  const canonicalProductId = selectedCatalogProduct?.id || resolvedProductId;
  const canonicalVariantId = matchedCatalogVariant?.id || undefined;

  const unitPrice = useMemo<number | null>(() => {
    if (isProductLoading || isProductError || !selectedCatalogProduct) return null;
    if (matchedCatalogVariant?.price != null) return Number(matchedCatalogVariant.price);
    if (selectedCatalogProduct.discountPrice != null) return Number(selectedCatalogProduct.discountPrice);
    if (selectedCatalogProduct.basePrice != null) return Number(selectedCatalogProduct.basePrice);
    return null;
  }, [isProductLoading, isProductError, matchedCatalogVariant, selectedCatalogProduct]);

  const [couponInput, setCouponInput] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    message: string;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState<boolean>(false);

  const {
    data: shippingSettings,
    isLoading: isShippingLoading,
    isError: isShippingError,
    refetch: refetchShipping,
  } = useQuery<{
    shippingEnabled: boolean;
    defaultShippingCharge: number;
    freeShippingEnabled: boolean;
    freeShippingThreshold: number;
    minOrderAmount: number | null;
    maxOrderAmount: number | null;
    minShippingCharge: number;
    maxShippingCharge: number;
  }>({
    queryKey: ['shipping-settings'],
    queryFn: () => ApiClient.get('/api/v1/shipping/settings'),
    staleTime: 60_000,
    retry: false,
  });

  const {
    data: taxSettings,
    isLoading: isTaxLoading,
    isError: isTaxError,
    refetch: refetchTax,
  } = useQuery<{
    gstEnabled: boolean;
    gstRate: number;
    taxMethod: 'exclusive' | 'inclusive';
    taxLabel: string;
  }>({
    queryKey: ['tax-settings'],
    queryFn: () => ApiClient.get('/api/v1/tax/settings'),
    staleTime: 60_000,
    retry: false,
  });

  const isProductOutOfStock = Boolean(
    selectedCatalogProduct &&
    (selectedCatalogProduct.isActive === false ||
      selectedCatalogProduct.inStock === false ||
      selectedCatalogProduct.stockStatus === 'OUT_OF_STOCK'),
  );
  const isVariantInvalid = Boolean(
    selectedCatalogProduct &&
    Array.isArray(selectedCatalogProduct.variants) &&
    selectedCatalogProduct.variants.length > 0 &&
    requestedVariantId &&
    !matchedCatalogVariant,
  );
  const isVariantInactive = Boolean(
    matchedCatalogVariant &&
    (matchedCatalogVariant.isActive === false || matchedCatalogVariant.stockStatus === 'OUT_OF_STOCK'),
  );
  const isAmountBelowMinimum = Boolean(
    !isProductLoading &&
    !isProductError &&
    !isShippingLoading &&
    !isTaxLoading &&
    unitPrice !== null &&
    unitPrice < 1,
  );
  const isProductSelectionInvalid =
    !resolvedProductId || isProductOutOfStock || isVariantInvalid || isVariantInactive || isAmountBelowMinimum;

  const isPricingError = isProductError || isShippingError || isTaxError || isProductSelectionInvalid;
  const isPricingLoading = !isPricingError && (isProductLoading || isShippingLoading || isTaxLoading || unitPrice === null);
  const isPricingReady = !isPricingLoading && !isPricingError && unitPrice !== null;

  const subtotal = unitPrice !== null ? unitPrice * quantity : 0;
  const baseShippingCost = useMemo(() => {
    if (!isPricingReady || !shippingSettings) return 0;
    const s = shippingSettings;
    if (!s.shippingEnabled) return 0;
    if (s.freeShippingEnabled && subtotal >= Number(s.freeShippingThreshold || 0)) return 0;
    let charge = Math.max(0, Number(s.defaultShippingCharge || 0));
    const minC = Math.max(0, Number(s.minShippingCharge || 0));
    const maxC = Math.max(0, Number(s.maxShippingCharge || 0));
    if (minC > 0) charge = Math.max(charge, minC);
    if (maxC > 0) charge = Math.min(charge, maxC);
    return Math.round(charge);
  }, [isPricingReady, shippingSettings, subtotal]);
  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const shippingCost = discountedSubtotal === 0 && discountAmount >= subtotal ? 0 : baseShippingCost;

  const gstEnabled = Boolean(taxSettings?.gstEnabled && Number(taxSettings?.gstRate || 0) > 0);
  const gstRate = gstEnabled ? Number(taxSettings?.gstRate || 0) : 0;
  const taxMethod = taxSettings?.taxMethod === 'inclusive' ? 'inclusive' : 'exclusive';
  const taxLabel = taxSettings?.taxLabel || 'GST';
  const taxAmount = useMemo(() => {
    if (!isPricingReady || !gstEnabled || discountedSubtotal <= 0) return 0;
    if (taxMethod === 'inclusive') {
      return Math.round((discountedSubtotal * gstRate) / (100 + gstRate));
    }
    return Math.round((discountedSubtotal * gstRate) / 100);
  }, [isPricingReady, gstEnabled, discountedSubtotal, taxMethod, gstRate]);
  const taxAddedToTotal = taxMethod === 'exclusive' ? taxAmount : 0;
  const totalAmount = isPricingReady ? Math.max(0, discountedSubtotal + shippingCost + taxAddedToTotal) : 0;
  const formattedTotal = totalAmount.toLocaleString('en-IN');

  const retryPricing = () => {
    void refetchProduct();
    void refetchShipping();
    void refetchTax();
  };

  const handleApplyCoupon = async (overrideCode?: string) => {
    const codeToTest = (overrideCode ?? couponInput).trim().toUpperCase();
    if (!codeToTest) {
      setCouponError('Invalid coupon code.');
      return;
    }
    setIsValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await ApiClient.post<any>('/api/v1/coupons/validate', {
        code: codeToTest,
        subtotal,
      });
      setAppliedCoupon({
        code: res.coupon.code,
        discountType: res.coupon.discountType,
        discountValue: res.coupon.discountValue,
        discountAmount: res.pricing.discountAmount,
        message: res.message || 'Coupon successfully applied.',
      });
      setCouponInput(res.coupon.code);
      setCouponError(null);
    } catch (err: any) {
      setAppliedCoupon(null);
      setCouponError(err?.message || 'Invalid coupon code.');
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
    setCouponInput('');
  };

  // Re-validate applied coupon whenever subtotal changes (e.g. quantity +/-)
  useEffect(() => {
    if (!appliedCoupon?.code) return;
    let cancelled = false;
    ApiClient.post<any>('/api/v1/coupons/validate', {
      code: appliedCoupon.code,
      subtotal,
    })
      .then((res) => {
        if (cancelled) return;
        setAppliedCoupon({
          code: res.coupon.code,
          discountType: res.coupon.discountType,
          discountValue: res.coupon.discountValue,
          discountAmount: res.pricing.discountAmount,
          message: res.message || 'Coupon successfully applied.',
        });
        setCouponError(null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setAppliedCoupon(null);
        setCouponError(err?.message || 'Coupon no longer applies to this order.');
      });
    return () => {
      cancelled = true;
    };
  }, [subtotal]);

  // Step 2: Saved Addresses & Delivery
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showAddressPicker, setShowAddressPicker] = useState<boolean>(false);
  const [isAddingNewAddress, setIsAddingNewAddress] = useState<boolean>(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
  const [orderDeliveryInstructions, setOrderDeliveryInstructions] = useState<string>('');
  const [isSavingAddress, setIsSavingAddress] = useState<boolean>(false);

  // Manual Address Form State
  const [addressForm, setAddressForm] = useState<AddressFormValues>({
    fullName: sessionData?.user?.name || '',
    phone: '',
    email: sessionData?.user?.email || '',
    whatsappNumber: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    stateName: '',
    postalCode: '',
    country: 'India',
    deliveryInstructions: '',
    label: 'Home',
    customLabel: '',
    isDefault: false,
    saveForLater: true,
  });

  // Query: Fetch saved addresses
  const {
    data: savedAddresses = [],
    isLoading: addressesLoading,
  } = useQuery<SavedAddress[]>({
    queryKey: ['saved-addresses'],
    queryFn: () => ApiClient.get<SavedAddress[]>('/api/v1/addresses'),
    enabled: Boolean(sessionData?.user),
  });

  // Automatically select the default address or first address on load
  useEffect(() => {
    if (savedAddresses.length > 0) {
      const defaultAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      if (!selectedAddressId || !savedAddresses.some((a) => a.id === selectedAddressId)) {
        setSelectedAddressId(defaultAddr.id);
      }
    } else {
      setSelectedAddressId(null);
    }
  }, [savedAddresses, selectedAddressId]);

  // Selected address object
  const selectedSavedAddress = useMemo(() => {
    if (!selectedAddressId) return null;
    return savedAddresses.find((a) => a.id === selectedAddressId) || null;
  }, [savedAddresses, selectedAddressId]);

  // Step 4: Payment
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);
  const [paymentUiState, setPaymentUiState] = useState<PaymentUiState>('IDLE');
  const [paymentOverlayError, setPaymentOverlayError] = useState<string | null>(null);
  const [pendingOrderMeta, setPendingOrderMeta] = useState<{
    orderId: string;
    orderNumber?: string;
    amountInr?: number;
  } | null>(null);

  const pollTimerRef = useRef<number | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);
  const callbackHandledRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const paymentStateRef = useRef<PaymentUiState>('IDLE');

  const setPaymentState = useCallback((next: PaymentUiState) => {
    paymentStateRef.current = next;
    setPaymentUiState(next);
  }, []);

  const PENDING_PAYMENT_STORAGE_KEY = 'taptch_pending_payment_order';

  const stopPaymentPolling = useCallback(() => {
    console.log('[RZP_DIAG] poll stop');
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (pollAbortRef.current) {
      pollAbortRef.current.abort();
      pollAbortRef.current = null;
    }
  }, []);

  const persistPendingPayment = (meta: { orderId: string; orderNumber?: string; amountInr?: number }) => {
    setPendingOrderMeta(meta);
    try {
      sessionStorage.setItem(PENDING_PAYMENT_STORAGE_KEY, JSON.stringify(meta));
    } catch {
      // Ignore storage quota errors
    }
  };

  const clearPendingPayment = () => {
    try {
      sessionStorage.removeItem(PENDING_PAYMENT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const finalizeConfirmedPayment = useCallback(
    async (orderId: string) => {
      stopPaymentPolling();
      clearPendingPayment();
      if (!isMountedRef.current) return;
      setPaymentUiState('PAYMENT_SUCCESS');
      if (queryJourneyId) {
        ApiClient.put('/api/v1/journey/active', {
          stage: 'COMPLETED',
          orderId,
        }).catch(() => { });
      }
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-journey', 'active'] });
      window.setTimeout(() => {
        if (isMountedRef.current) {
          navigate(`/orders/${orderId}/confirmation`);
        }
      }, 650);
    },
    [navigate, queryClient, queryJourneyId, stopPaymentPolling],
  );

  const checkAuthoritativeStatus = useCallback(
    async (orderId: string): Promise<'CAPTURED' | 'PROCESSING' | 'FAILED' | 'ABANDONED' | 'ERROR'> => {
      try {
        const res = await ApiClient.get<{
          authoritativeState: 'CAPTURED' | 'PROCESSING' | 'FAILED' | 'ABANDONED' | 'REFUNDED' | 'COD_PENDING';
          failureReason?: string;
        }>(`/api/v1/orders/${orderId}/payment-status`);

        if (!isMountedRef.current) return 'ERROR';
        if (res.authoritativeState === 'CAPTURED') {
          await finalizeConfirmedPayment(orderId);
          return 'CAPTURED';
        }
        if (res.authoritativeState === 'FAILED') {
          stopPaymentPolling();
          clearPendingPayment();
          setPaymentOverlayError(res.failureReason || 'Payment failed. You can retry safely.');
          setPaymentUiState('PAYMENT_FAILED');
          setIsSubmittingOrder(false);
          return 'FAILED';
        }
        if (res.authoritativeState === 'ABANDONED') {
          stopPaymentPolling();
          setPaymentOverlayError(null);
          setPaymentUiState('PAYMENT_CANCELLED');
          setIsSubmittingOrder(false);
          return 'ABANDONED';
        }
        return 'PROCESSING';
      } catch {
        return 'ERROR';
      }
    },
    [finalizeConfirmedPayment, stopPaymentPolling],
  );

  const startPaymentPolling = useCallback(
    (orderId: string) => {
      console.log('[RZP_DIAG] poll start', { orderId });
      stopPaymentPolling();
      setPaymentUiState('PAYMENT_PROCESSING');
      const startedAt = Date.now();
      const MAX_POLL_MS = 60_000;
      const BACKOFF_MS = [2000, 3000, 5000, 8000, 10000];
      let attempt = 0;

      const controller = new AbortController();
      pollAbortRef.current = controller;

      const scheduleNext = () => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
        attempt += 1;
        pollTimerRef.current = window.setTimeout(async () => {
          if (!isMountedRef.current || controller.signal.aborted) {
            stopPaymentPolling();
            return;
          }
          const state = await checkAuthoritativeStatus(orderId);
          if (controller.signal.aborted || !isMountedRef.current) return;
          if (state === 'CAPTURED' || state === 'FAILED' || state === 'ABANDONED') {
            stopPaymentPolling();
            return;
          }
          if (Date.now() - startedAt >= MAX_POLL_MS) {
            stopPaymentPolling();
            if (isMountedRef.current) {
              setPaymentUiState('UNCERTAIN_TIMEOUT');
              setIsSubmittingOrder(false);
            }
            return;
          }
          scheduleNext();
        }, delay);
      };

      scheduleNext();
    },
    [checkAuthoritativeStatus, stopPaymentPolling],
  );

  useEffect(() => {
    isMountedRef.current = true;
    try {
      const savedRaw = sessionStorage.getItem(PENDING_PAYMENT_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed?.orderId) {
          setPendingOrderMeta(parsed);
          setPaymentUiState('VERIFYING_PAYMENT');
          void checkAuthoritativeStatus(parsed.orderId).then((st) => {
            if (st === 'PROCESSING' || st === 'ERROR') {
              startPaymentPolling(parsed.orderId);
            }
          });
        }
      }
    } catch {
      // Ignore malformed sessionStorage
    }
    return () => {
      isMountedRef.current = false;
      stopPaymentPolling();
    };
  }, [checkAuthoritativeStatus, startPaymentPolling, stopPaymentPolling]);

  const launchRazorpayForOrder = useCallback(
    async (params: {
      orderId: string;
      orderNumber?: string;
      amountInr?: number;
      razorpayOrderId: string;
      amountInPaise: number;
      currency?: string;
      keyId?: string;
      prefill?: { name?: string; email?: string; contact?: string };
    }) => {
      callbackHandledRef.current = false;
      setPaymentOverlayError(null);
      setPaymentUiState('OPENING_CHECKOUT');
      persistPendingPayment({
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        amountInr: params.amountInr,
      });

      await openRazorpayStandardCheckout({
        keyId: params.keyId,
        orderId: params.razorpayOrderId,
        amountInPaise: params.amountInPaise,
        currency: params.currency || 'INR',
        name: 'NFC Smart Card Order',
        description: `Order #${params.orderNumber || params.orderId}`,
        prefill: params.prefill,
        onSuccess: async (rzpResp) => {
          callbackHandledRef.current = true;
          if (!isMountedRef.current) return;
          setPaymentUiState('VERIFYING_PAYMENT');
          try {
            await ApiClient.post(`/api/v1/orders/${params.orderId}/verify-payment`, {
              paymentMethod: 'razorpay',
              razorpay_order_id: rzpResp.razorpay_order_id,
              razorpay_payment_id: rzpResp.razorpay_payment_id,
              razorpay_signature: rzpResp.razorpay_signature,
            });
            await finalizeConfirmedPayment(params.orderId);
          } catch {
            // Reconcile authoritatively with backend / Razorpay before deciding failure
            const st = await checkAuthoritativeStatus(params.orderId);
            if (st === 'PROCESSING' || st === 'ERROR') {
              startPaymentPolling(params.orderId);
            }
          }
        },
        onDismiss: () => {
          if (callbackHandledRef.current || !isMountedRef.current) return;
          callbackHandledRef.current = true;
          stopPaymentPolling();
          clearPendingPayment();
          setIsSubmittingOrder(false);
          setPaymentOverlayError('Payment cancelled, you were not charged.');
          setPaymentUiState('PAYMENT_CANCELLED');
          void ApiClient.post<{ status?: string }>(`/api/v1/orders/${params.orderId}/cancel-payment`, {})
            .then((res) => {
              if (!isMountedRef.current) return;
              if (res?.status === 'PAID' || res?.status === 'AUTHORIZED') {
                void finalizeConfirmedPayment(params.orderId);
              }
            })
            .catch(() => {
              // Keep cancelled UI with Retry; webhook remains source of truth for any late capture
            });
        },
        onFailed: (msg) => {
          callbackHandledRef.current = true;
          if (!isMountedRef.current) return;
          stopPaymentPolling();
          clearPendingPayment();
          setIsSubmittingOrder(false);
          setPaymentOverlayError(msg || 'Payment cancelled, you were not charged.');
          setPaymentUiState('PAYMENT_CANCELLED');
          void ApiClient.post<{ status?: string }>(`/api/v1/orders/${params.orderId}/cancel-payment`, {})
            .then((res) => {
              if (!isMountedRef.current) return;
              if (res?.status === 'PAID' || res?.status === 'AUTHORIZED') {
                void finalizeConfirmedPayment(params.orderId);
              }
            })
            .catch(() => {
              // Keep cancelled UI with Retry
            });
        },
      });
    },
    [checkAuthoritativeStatus, finalizeConfirmedPayment, startPaymentPolling],
  );

  const handleRetryPayment = useCallback(async () => {
    if (!pendingOrderMeta?.orderId) {
      setPaymentUiState('IDLE');
      return;
    }
    setPaymentOverlayError(null);
    setPaymentUiState('PREPARING_PAYMENT');
    try {
      const retryRes = await ApiClient.post<any>(
        `/api/v1/orders/${pendingOrderMeta.orderId}/retry-razorpay`,
        {},
      );
      if (retryRes.alreadyPaid) {
        await finalizeConfirmedPayment(pendingOrderMeta.orderId);
        return;
      }
      await launchRazorpayForOrder({
        orderId: pendingOrderMeta.orderId,
        orderNumber: retryRes.orderNumber || pendingOrderMeta.orderNumber,
        amountInr: pendingOrderMeta.amountInr,
        razorpayOrderId: retryRes.razorpayOrderId,
        amountInPaise: retryRes.amountInPaise,
        currency: retryRes.currency,
        keyId: retryRes.keyId,
      });
    } catch (err: any) {
      setPaymentOverlayError(err?.message || 'Unable to restart payment. Please try again.');
      setPaymentUiState('PAYMENT_FAILED');
      setIsSubmittingOrder(false);
    }
  }, [finalizeConfirmedPayment, launchRazorpayForOrder, pendingOrderMeta]);

  // Form Field Change Handler
  const handleAddressFieldChange = (field: keyof AddressFormValues, value: any) => {
    setAddressForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formBannerError) setFormBannerError(null);
  };

  // Phone normalization for Indian mobile numbers (handles +91, 91, 0 prefixes)
  const normalizeIndianPhone = (raw: string): string => {
    let clean = raw.replace(/\D/g, '');
    if (clean.length === 12 && clean.startsWith('91')) {
      clean = clean.slice(2);
    } else if (clean.length === 11 && clean.startsWith('0')) {
      clean = clean.slice(1);
    }
    return clean;
  };

  // Address Validation
  const validateAddressForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!addressForm.fullName.trim()) errors.fullName = 'Full name is required';
    const cleanPhone = normalizeIndianPhone(addressForm.phone);
    if (!addressForm.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      errors.phone = 'Please enter a valid 10-digit mobile number';
    }
    if (!addressForm.addressLine1.trim()) {
      errors.addressLine1 = 'Street / House / Flat details are required';
    } else if (addressForm.addressLine1.trim().length < 5) {
      errors.addressLine1 = 'Street address must be at least 5 characters long';
    }
    if (!addressForm.city.trim()) errors.city = 'City / District is required';
    if (!addressForm.stateName.trim()) errors.stateName = 'State is required';
    if (!addressForm.postalCode.trim()) {
      errors.postalCode = 'PIN code is required';
    } else if (!/^\d{6}$/.test(addressForm.postalCode.replace(/\D/g, ''))) {
      errors.postalCode = 'Please enter a valid 6-digit PIN code';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step Navigation Handlers
  const handleNextStep = () => {
    setFormBannerError(null);
    setErrorReferenceId(null);

    if (currentStep === 1) {
      setCurrentStep(2);
      setMaxStepReached((prev) => Math.max(prev, 2) as CheckoutStep);
    } else if (currentStep === 2) {
      if (savedAddresses.length > 0 && !isAddingNewAddress) {
        if (!selectedAddressId) {
          setFormBannerError('Please select a delivery address or enter a new one.');
          return;
        }
      } else {
        if (!validateAddressForm()) {
          setFormBannerError('Please fix the highlighted fields in your address.');
          return;
        }

        // Auto-persist address to user's address book for future purchases
        if (addressForm.saveForLater !== false && sessionData?.user && !editingAddress) {
          ApiClient.post<SavedAddress>('/api/v1/addresses', {
            recipientName: addressForm.fullName.trim(),
            phone: normalizeIndianPhone(addressForm.phone),
            email: addressForm.email?.trim() || undefined,
            whatsappNumber: addressForm.whatsappNumber ? normalizeIndianPhone(addressForm.whatsappNumber) : undefined,
            addressLine1: addressForm.addressLine1.trim(),
            addressLine2: addressForm.addressLine2?.trim() || undefined,
            city: addressForm.city.trim(),
            state: addressForm.stateName.trim(),
            postalCode: addressForm.postalCode.trim(),
            country: addressForm.country || 'India',
            deliveryInstructions: orderDeliveryInstructions || addressForm.deliveryInstructions?.trim() || undefined,
            label: addressForm.label || 'Home',
            customLabel: addressForm.customLabel?.trim() || undefined,
            isDefault: savedAddresses.length === 0,
          }).then((created) => {
            queryClient.invalidateQueries({ queryKey: ['saved-addresses'] });
            setSelectedAddressId(created.id);
          }).catch(() => { });
        }
      }
      setCurrentStep(3);
      setMaxStepReached((prev) => Math.max(prev, 3) as CheckoutStep);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevStep = () => {
    setFormBannerError(null);
    setErrorReferenceId(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as CheckoutStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Save new address from modal or manual form
  const handleSaveNewAddress = async () => {
    if (!validateAddressForm()) return;
    if (!editingAddress && savedAddresses.length >= 5) {
      setFormBannerError('Maximum 5 saved addresses reached. Please delete an older address to save this one, or proceed with checkout directly.');
      return;
    }

    setIsSavingAddress(true);
    setFormBannerError(null);

    try {
      if (editingAddress) {
        const updated = await ApiClient.patch<SavedAddress>(`/api/v1/addresses/${editingAddress.id}`, {
          recipientName: addressForm.fullName.trim(),
          phone: normalizeIndianPhone(addressForm.phone),
          email: addressForm.email?.trim() || undefined,
          whatsappNumber: addressForm.whatsappNumber ? normalizeIndianPhone(addressForm.whatsappNumber) : undefined,
          addressLine1: addressForm.addressLine1.trim(),
          addressLine2: addressForm.addressLine2?.trim() || undefined,
          city: addressForm.city.trim(),
          state: addressForm.stateName.trim(),
          postalCode: addressForm.postalCode.trim(),
          country: addressForm.country || 'India',
          deliveryInstructions: addressForm.deliveryInstructions?.trim() || undefined,
          label: addressForm.label || 'Home',
          customLabel: addressForm.customLabel?.trim() || undefined,
          isDefault: addressForm.isDefault,
        });
        await queryClient.invalidateQueries({ queryKey: ['saved-addresses'] });
        setSelectedAddressId(updated.id);
        setEditingAddress(null);
        setIsAddingNewAddress(false);
        setShowAddressPicker(false);
      } else {
        const created = await ApiClient.post<SavedAddress>('/api/v1/addresses', {
          recipientName: addressForm.fullName.trim(),
          phone: normalizeIndianPhone(addressForm.phone),
          email: addressForm.email?.trim() || undefined,
          whatsappNumber: addressForm.whatsappNumber ? normalizeIndianPhone(addressForm.whatsappNumber) : undefined,
          addressLine1: addressForm.addressLine1.trim(),
          addressLine2: addressForm.addressLine2?.trim() || undefined,
          city: addressForm.city.trim(),
          state: addressForm.stateName.trim(),
          postalCode: addressForm.postalCode.trim(),
          country: addressForm.country || 'India',
          deliveryInstructions: addressForm.deliveryInstructions?.trim() || undefined,
          label: addressForm.label || 'Home',
          customLabel: addressForm.customLabel?.trim() || undefined,
          isDefault: addressForm.isDefault,
        });
        await queryClient.invalidateQueries({ queryKey: ['saved-addresses'] });
        setSelectedAddressId(created.id);
        setIsAddingNewAddress(false);
        setShowAddressPicker(false);
      }
    } catch (err: any) {
      const message = err?.message || 'Unable to save address. Please verify your details.';
      setFormBannerError(message);
      if (err?.referenceId) setErrorReferenceId(err.referenceId);
    } finally {
      setIsSavingAddress(false);
    }
  };

  // Delete saved address
  const handleDeleteAddress = async (id: string) => {
    try {
      await ApiClient.delete(`/api/v1/addresses/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['saved-addresses'] });
      if (selectedAddressId === id) {
        const remaining = savedAddresses.filter((a) => a.id !== id);
        setSelectedAddressId(remaining.length > 0 ? remaining[0].id : null);
      }
    } catch (err: any) {
      setFormBannerError(err?.message || 'Failed to delete address.');
    }
  };

  // Set default address
  const handleSetDefaultAddress = async (id: string) => {
    try {
      await ApiClient.post(`/api/v1/addresses/${id}/default`, {});
      await queryClient.invalidateQueries({ queryKey: ['saved-addresses'] });
    } catch (err: any) {
      setFormBannerError(err?.message || 'Failed to set default address.');
    }
  };

  // Edit existing address
  const handleStartEditAddress = (addr: SavedAddress) => {
    setEditingAddress(addr);
    setAddressForm({
      fullName: addr.recipientName,
      phone: addr.phone,
      email: addr.email || '',
      whatsappNumber: addr.whatsappNumber || '',
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 || '',
      city: addr.city,
      stateName: addr.state,
      postalCode: addr.postalCode,
      country: (addr as any).country || 'India',
      deliveryInstructions: addr.deliveryInstructions || '',
      label: addr.label,
      customLabel: addr.customLabel || '',
      isDefault: addr.isDefault,
      saveForLater: false,
    });
    setIsAddingNewAddress(true);
    setShowAddressPicker(false);
  };

  // Final Order Submission Handler
  const handlePlaceOrder = async () => {
    if (isSubmittingOrder) return;
    if (!sessionData?.user) {
      setShowAuthModal(true);
      return;
    }
    if (isProductSelectionInvalid || isProductError || !selectedCatalogProduct || !canonicalProductId || totalAmount < 1) {
      setFormBannerError(
        !resolvedProductId
          ? 'No NFC card product is selected. Please choose a card before placing your order.'
          : isProductOutOfStock || isVariantInactive
            ? 'This card is currently out of stock.'
            : isVariantInvalid
              ? 'Please select a valid variant for this product.'
              : isAmountBelowMinimum || totalAmount < 1
                ? 'Order total must be at least ₹1 to proceed.'
                : 'Unable to verify the selected NFC card product. Please return to card selection.',
      );
      return;
    }

    setIsSubmittingOrder(true);
    setFormBannerError(null);
    setErrorReferenceId(null);

    try {
      let shippingAddressPayload: any;

      if (savedAddresses.length > 0 && !isAddingNewAddress && selectedSavedAddress) {
        shippingAddressPayload = {
          fullName: selectedSavedAddress.recipientName,
          phone: normalizeIndianPhone(selectedSavedAddress.phone),
          email: selectedSavedAddress.email || sessionData?.user?.email || '',
          whatsappNumber: selectedSavedAddress.whatsappNumber ? normalizeIndianPhone(selectedSavedAddress.whatsappNumber) : undefined,
          addressLine1: selectedSavedAddress.addressLine1,
          addressLine2: selectedSavedAddress.addressLine2 || undefined,
          city: selectedSavedAddress.city,
          state: selectedSavedAddress.state,
          postalCode: selectedSavedAddress.postalCode,
          country: (selectedSavedAddress as any).country || 'India',
          deliveryInstructions: orderDeliveryInstructions || selectedSavedAddress.deliveryInstructions || undefined,
        };

        ApiClient.post(`/api/v1/addresses/${selectedSavedAddress.id}/use`, {}).catch(() => { });
      } else {
        shippingAddressPayload = {
          fullName: addressForm.fullName.trim(),
          phone: normalizeIndianPhone(addressForm.phone),
          email: addressForm.email?.trim() || sessionData?.user?.email || '',
          whatsappNumber: addressForm.whatsappNumber ? normalizeIndianPhone(addressForm.whatsappNumber) : undefined,
          addressLine1: addressForm.addressLine1.trim(),
          addressLine2: addressForm.addressLine2?.trim() || undefined,
          city: addressForm.city.trim(),
          state: addressForm.stateName.trim(),
          postalCode: addressForm.postalCode.trim(),
          country: addressForm.country || 'India',
          deliveryInstructions: orderDeliveryInstructions || addressForm.deliveryInstructions?.trim() || undefined,
        };

        if (addressForm.saveForLater && sessionData?.user) {
          ApiClient.post('/api/v1/addresses', {
            recipientName: addressForm.fullName.trim(),
            phone: normalizeIndianPhone(addressForm.phone),
            email: addressForm.email?.trim() || undefined,
            whatsappNumber: addressForm.whatsappNumber ? normalizeIndianPhone(addressForm.whatsappNumber) : undefined,
            addressLine1: addressForm.addressLine1,
            addressLine2: addressForm.addressLine2 || undefined,
            city: addressForm.city,
            state: addressForm.stateName,
            postalCode: addressForm.postalCode,
            country: addressForm.country || 'India',
            deliveryInstructions: addressForm.deliveryInstructions || undefined,
            label: addressForm.label || 'Home',
            customLabel: addressForm.customLabel || undefined,
            isDefault: addressForm.isDefault,
          }).catch(() => { });
        }
      }

      const resolvedDesignSnapshot =
        cardDesign
          ? {
            ...cardDesign,
            capturedAt: new Date().toISOString(),
          }
          : studioDesignSnapshot ||
          activeDraft?.simpleCard ||
          (searchParams.get('name')
            ? {
              cardCustomization: {
                name: searchParams.get('name') || '',
                title: searchParams.get('title') || '',
                extra: searchParams.get('extra') || '',
                finish: searchParams.get('finish') || 'gold',
                style: searchParams.get('style') || 'executive-minimal',
                surface: searchParams.get('surface') || cardMaterial,
                material: cardMaterial,
              },
              capturedAt: new Date().toISOString(),
            }
            : null);

      const orderPayload = {
        designId: queryDesignId && queryDesignId !== 'draft' ? queryDesignId : (fetchedDesign?.id || undefined),
        designSnapshot: resolvedDesignSnapshot,
        productId: canonicalProductId,
        variantId: canonicalVariantId,
        quantity,
        cardMaterial,
        materialRate: pricingBreakdown.materialRate,
        designRate: pricingBreakdown.designRate,
        shippingAddress: shippingAddressPayload,
        paymentMethod,
        couponCode: appliedCoupon?.code || undefined,
        idempotencyKey: idempotencyKeyRef.current,
        notes: orderDeliveryInstructions || undefined,
      };

      if (import.meta.env.DEV) {
        console.debug('[Checkout Diagnostic] Submitting order', {
          currentProductId: canonicalProductId,
          currentVariantId: canonicalVariantId ?? null,
          urlProductId,
          urlVariantId: urlVariantId ?? null,
          urlDraftId,
          requestedVariantId: requestedVariantId ?? null,
          selectedCatalogProductId: selectedCatalogProduct?.id ?? null,
          matchedCatalogVariantId: matchedCatalogVariant?.id ?? null,
          matchedCatalogVariantParentProductId:
            matchedCatalogVariant?.productId ?? selectedCatalogProduct?.id ?? null,
          cardDesignProductId: cardDesign?.productId ?? null,
          cardDesignVariantId: cardDesign?.variantId ?? null,
          draftProductId: activeDraft?.productId ?? null,
          draftVariantId: activeDraft?.variantId ?? null,
          outgoingOrderPayload: {
            designId: orderPayload.designId,
            productId: orderPayload.productId,
            variantId: orderPayload.variantId,
            quantity: orderPayload.quantity,
            cardMaterial: orderPayload.cardMaterial,
            paymentMethod: orderPayload.paymentMethod,
            couponCode: orderPayload.couponCode,
            idempotencyKey: orderPayload.idempotencyKey,
          },
        });
      }

      if (paymentMethod === 'razorpay') {
        setPaymentOverlayError(null);
        setPaymentUiState('PREPARING_PAYMENT');
      }

      const createdOrder = await ApiClient.post<any>('/api/v1/orders', orderPayload);

      if (paymentMethod === 'razorpay' && (createdOrder.razorpayOrderId || createdOrder.gatewayOrderId)) {
        await launchRazorpayForOrder({
          orderId: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          amountInr: Number(createdOrder.amount || totalAmount || 0),
          keyId: createdOrder.keyId,
          razorpayOrderId: createdOrder.razorpayOrderId || createdOrder.gatewayOrderId,
          amountInPaise: createdOrder.amountInPaise || Math.round(Number(createdOrder.amount || 0) * 100),
          currency: createdOrder.currency || 'INR',
          prefill: {
            name: orderPayload.shippingAddress?.recipientName || undefined,
            email: orderPayload.shippingAddress?.email || undefined,
            contact: orderPayload.shippingAddress?.phone || undefined,
          },
        });
        return;
      }

      if (queryJourneyId) {
        ApiClient.put('/api/v1/journey/active', {
          stage: paymentMethod === 'cod' ? 'COMPLETED' : 'PAYMENT_PENDING',
          orderId: createdOrder.id,
        }).catch(() => { });
      }
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-journey', 'active'] });
      navigate(`/orders/${createdOrder.id}/confirmation`);
    } catch (err: any) {
      console.error('Order submission error:', err);
      setPaymentUiState('IDLE');
      const safeMessage = err?.message || 'We could not place your order. Please check your information and try again.';
      setFormBannerError(safeMessage);
      if (err?.referenceId) {
        setErrorReferenceId(err.referenceId);
      }
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const getProductName = (mat: string) => {
    switch (mat) {
      case 'metal':
        return 'Metal NFC Card';
      case 'wood':
        return 'Wood NFC Card';
      case 'matte':
        return 'Matte NFC Card';
      case 'pvc':
      default:
        return 'PVC NFC Card';
    }
  };

  return (
    <div data-theme="light" className="min-h-dvh bg-[#f3f4f5] text-[#191c1d] flex flex-col">
      {/* Monochrome Checkout Header */}
      <header className="sticky top-0 z-30 bg-[#f8f9fa]/90 backdrop-blur-xl border-b border-[#e1e3e4]">
        <div className="max-w-[1280px] mx-auto px-[clamp(16px,4vw,32px)] h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-10 h-10 -ml-2 rounded-full text-[#191c1d] hover:bg-[#edeeef] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title="Go Back"
              aria-label="Go back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div
              className="flex items-center gap-2 cursor-pointer select-none min-w-0"
              onClick={() => navigate('/')}
              role="button"
              tabIndex={0}
              aria-label="Taptch Home"
            >
              <BrandLogo variant="symbol" className="w-6 h-6 shrink-0" />
              <span className="font-medium tracking-[-0.03em] text-lg text-[#000000] lowercase truncate">
                {defaultBrandConfig.name.toLowerCase()}.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[#5f5e61] font-medium shrink-0">
            <Lock className="w-3.5 h-3.5 text-[#000000]" />
            <span className="hidden sm:inline">256-Bit Encrypted Checkout</span>
            <span className="sm:hidden">Secure</span>
          </div>
        </div>

        {/* 3-Step Monochrome Progress Indicator */}
        <div className="max-w-xl mx-auto px-[clamp(16px,4vw,32px)] pb-3">
          <div className="flex items-center justify-between relative">
            <div className="absolute left-5 right-5 top-3.5 -translate-y-1/2 h-[1px] bg-[#c7c6ca] z-0" />
            <div
              className="absolute left-5 top-3.5 -translate-y-1/2 h-[1.5px] bg-[#000000] transition-all duration-300 z-0"
              style={{ width: `${((currentStep - 1) / (STEPS.length - 1)) * (100 - (100 / STEPS.length))}%` }}
            />
            {STEPS.map((step) => {
              const isPassed = step.id < currentStep;
              const isCurrent = step.id === currentStep;
              const isAccessible = step.id <= maxStepReached;

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    if (isAccessible) {
                      setCurrentStep(step.id as CheckoutStep);
                    }
                  }}
                  disabled={!isAccessible}
                  aria-label={`Step ${step.id}: ${step.label}`}
                  className={`relative z-10 flex flex-col items-center transition-opacity ${!isAccessible ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
                    }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${isPassed || isCurrent
                      ? 'bg-[#000000] text-[#ffffff]'
                      : 'bg-[#f3f4f5] text-[#5f5e61] border border-[#c7c6ca]'
                      }`}
                  >
                    {isPassed ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : step.id}
                  </div>
                  <span
                    className={`text-xs mt-1 transition-colors ${isCurrent
                      ? 'text-[#000000] font-medium'
                      : isPassed
                        ? 'text-[#191c1d]'
                        : 'text-[#5f5e61]'
                      }`}
                  >
                    {step.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Area (Flat, Grounded Directly on #f3f4f5) */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-[clamp(16px,4vw,32px)] py-6 sm:py-10 pb-32 lg:pb-16">
        {formBannerError && (
          <div className="mb-8 py-4 border-y border-[#ba1a1a]/30 text-[#93000a] flex items-start gap-3 text-xs sm:text-sm">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#ba1a1a] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-[#93000a]">
                {formBannerError.toLowerCase().includes('authentication')
                  ? 'Sign in required to place order'
                  : 'Please review your information'}
              </p>
              <p className="text-[#93000a]/85 mt-0.5 wrap-anywhere">
                {formBannerError.toLowerCase().includes('authentication')
                  ? 'You must be signed in to your account so your physical NFC card can be linked to your profile and tracked during shipment.'
                  : formBannerError}
              </p>
              {formBannerError.toLowerCase().includes('authentication') && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const redirect = encodeURIComponent(window.location.pathname + window.location.search);
                      navigate(`/login?redirect=${redirect}`);
                    }}
                    className="min-h-[40px] px-5 py-2 rounded-full bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] font-medium text-xs transition-colors cursor-pointer"
                  >
                    Sign In to Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const redirect = encodeURIComponent(window.location.pathname + window.location.search);
                      navigate(`/register?redirect=${redirect}`);
                    }}
                    className="min-h-[40px] px-5 py-2 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] font-medium text-xs transition-colors cursor-pointer"
                  >
                    Create Free Account
                  </button>
                </div>
              )}
              {errorReferenceId && (
                <p className="text-xs text-[#93000a] mt-1 font-mono wrap-anywhere">
                  Reference: <span className="font-medium">{errorReferenceId}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setFormBannerError(null);
                setErrorReferenceId(null);
              }}
              className="text-[#93000a] hover:opacity-70 p-2 rounded-full cursor-pointer shrink-0"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Checkout Wizard Steps (Flat, Borderless) */}
          <div className="lg:col-span-7 xl:col-span-8 min-w-0 space-y-8">
            {/* STEP 1: SELECTED NFC SMART CARD */}
            {currentStep === 1 && (
              <div className="space-y-8">
                <div className="min-w-0">
                  <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] block mb-1">
                    Step 01 · Verification
                  </span>
                  <h2 className="text-2xl sm:text-[28px] font-medium tracking-[-0.02em] text-[#000000]">
                    Selected NFC Smart Card
                  </h2>
                  <p className="text-sm text-[#5f5e61] mt-1">
                    Review your selected card, preview artwork, and choose quantity.
                  </p>
                </div>

                {isProductLoading ? (
                  <div className="py-5 border-y border-[#e1e3e4] flex items-center justify-between gap-3 animate-pulse">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-10 rounded-lg bg-[#e7e8e9] shrink-0" />
                      <div className="space-y-2">
                        <div className="h-4 w-40 rounded-full bg-[#e7e8e9]" />
                        <div className="h-3 w-24 rounded-full bg-[#edeeef]" />
                      </div>
                    </div>
                    <div className="h-5 w-16 rounded-full bg-[#e7e8e9]" />
                  </div>
                ) : isProductError ? (
                  <div className="py-4 border-y border-[#ba1a1a]/30 flex items-center justify-between gap-3 text-xs text-[#93000a]">
                    <span>Unable to load selected product details. Please retry.</span>
                    <button
                      type="button"
                      onClick={() => refetchProduct()}
                      className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#e7e8e9] text-[#000000] font-medium shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="py-3.5 border-y border-[#e1e3e4] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {cardDesign && resolvedDesignTheme && (
                        <NfcCardArtwork
                          side="front"
                          design={cardDesign}
                          variant={resolvedDesignTheme}
                          size="xs"
                          className="shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-base font-medium text-[#000000] wrap-anywhere">
                          {selectedCatalogProduct?.name || getProductName(cardMaterial)}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#5f5e61]">
                          <span className="uppercase">{cardMaterial}</span>
                          <span>&middot;</span>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 shrink-0"
                              style={{
                                backgroundColor:
                                  selectedCatalogProduct?.color || matchedCatalogVariant?.color || '#000000',
                              }}
                            />
                            <span className="wrap-anywhere">
                              {selectedCatalogProduct?.colorName || matchedCatalogVariant?.name || 'Black'}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {isPricingLoading ? (
                        <span className="inline-block h-5 w-16 rounded bg-[#e7e8e9] animate-pulse align-middle" aria-label="Loading price" />
                      ) : isPricingError || unitPrice === null ? (
                        <span className="text-xs font-medium text-[#ba1a1a]">Unavailable</span>
                      ) : (
                        <span className="text-base font-medium text-[#000000] tabular-nums">
                          ₹{unitPrice.toLocaleString('en-IN')}
                        </span>
                      )}
                      <span className="block text-[11px] text-[#5f5e61]">per card</span>
                    </div>
                  </div>
                )}

                {/* Mobile Inline Coupon Code Section (immediately under card details on <1024px) */}
                <div className="lg:hidden bg-[#ffffff] rounded-[20px] p-4 border border-[#e1e3e4] space-y-2.5">
                  <label
                    htmlFor="mobile-inline-coupon-input"
                    className="text-xs font-medium text-[#000000] flex items-center gap-1.5"
                  >
                    <Ticket className="w-3.5 h-3.5 text-[#5f5e61]" />
                    <span>Promo / Coupon Code</span>
                  </label>
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#f3f4f5] px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-[#1F7A4D]">
                          {appliedCoupon.code}
                        </span>
                        <p className="text-[11px] text-[#1F7A4D] mt-0.5">
                          {appliedCoupon.message} (-₹{discountAmount.toLocaleString('en-IN')})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-xs font-medium text-[#5f5e61] hover:text-[#000000] px-2 py-1 rounded shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        id="mobile-inline-coupon-input"
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponError) setCouponError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyCoupon();
                          }
                        }}
                        placeholder="Enter coupon code"
                        className="flex-1 min-w-0 px-3 py-2.5 text-xs font-mono uppercase bg-[#ffffff] border border-[#e1e3e4] rounded-lg focus:outline-none focus:border-[#000000]"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyCoupon()}
                        disabled={isValidatingCoupon || !couponInput.trim()}
                        className="px-4 py-2.5 rounded-lg text-xs font-medium bg-[#000000] text-[#ffffff] hover:bg-[#1c1b1c] disabled:opacity-40 shrink-0 min-h-[40px]"
                      >
                        {isValidatingCoupon ? 'Applying...' : 'Apply'}
                      </button>
                    </div>
                  )}
                  {couponError && (
                    <p className="text-[11px] text-[#ba1a1a]" role="alert">
                      {couponError}
                    </p>
                  )}
                </div>

                {/* Live Card Artwork Preview (Flat, No Border Box) */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium text-[#000000]">Live Card Artwork Preview</span>
                    <div className="inline-flex items-center p-1 rounded-full bg-[#e7e8e9]">
                      <button
                        type="button"
                        onClick={() => setPreviewSide('front')}
                        className={`min-h-[34px] text-xs px-4 py-1 rounded-full font-medium transition-colors cursor-pointer ${previewSide === 'front'
                          ? 'bg-[#000000] text-[#ffffff]'
                          : 'text-[#5f5e61] hover:text-[#000000]'
                          }`}
                      >
                        Front Side
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewSide('back')}
                        className={`min-h-[34px] text-xs px-4 py-1 rounded-full font-medium transition-colors cursor-pointer ${previewSide === 'back'
                          ? 'bg-[#000000] text-[#ffffff]'
                          : 'text-[#5f5e61] hover:text-[#000000]'
                          }`}
                      >
                        Back Side
                      </button>
                    </div>
                  </div>

                  <div className="w-full max-w-[360px] mx-auto flex flex-col items-center">
                    {isCardDesignLoading || isDesignLoading || isRenderingArtwork ? (
                      <div className="w-full aspect-[1.586/1] rounded-[14px] bg-[#e7e8e9] flex flex-col items-center justify-center p-4 space-y-2 animate-pulse">
                        <Loader2 className="w-6 h-6 animate-spin text-[#000000]" />
                        <span className="text-xs text-[#5f5e61]">Loading custom artwork...</span>
                      </div>
                    ) : cardDesign && resolvedDesignTheme ? (
                      <>
                        <NfcCardArtwork
                          side={previewSide}
                          design={cardDesign}
                          variant={resolvedDesignTheme}
                          size="full"
                          allowFlip={true}
                          showFlipHint={false}
                          onFlip={(s) => setPreviewSide(s)}
                        />
                        <button
                          type="button"
                          onClick={() => setPreviewSide(previewSide === 'front' ? 'back' : 'front')}
                          className="mt-4 min-h-[38px] px-4 py-1.5 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <span>{previewSide === 'front' ? 'Flip to back' : 'Flip to front'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const params = new URLSearchParams();
                            const resolvedDraft = urlDraftId || cardDesign.id;
                            if (resolvedDraft) params.set('draftId', resolvedDraft);
                            if (cardDesign.variantId) params.set('variantId', cardDesign.variantId);
                            const qs = params.toString();
                            navigate(`/studio/${encodeURIComponent(cardDesign.productId)}${qs ? `?${qs}` : ''}`);
                          }}
                          className="mt-3 text-xs font-medium text-[#000000] hover:underline underline-offset-4 text-center cursor-pointer"
                        >
                          Customize in Design Studio
                        </button>
                      </>
                    ) : (
                      <div className="py-6 text-center space-y-3">
                        <p className="text-sm font-medium text-[#000000]">
                          {cardDesignError || 'Design not found. Back to Studio'}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate(canonicalProductId ? `/studio/${encodeURIComponent(canonicalProductId)}` : '/nfc-cards')}
                          className="min-h-[40px] px-5 py-2 rounded-full bg-[#000000] text-[#ffffff] text-xs font-medium cursor-pointer"
                        >
                          {canonicalProductId ? 'Back to Studio' : 'Browse NFC Cards'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Technical Specifications Accordion (Borderless Hairline) */}
                  <div className="border-t border-[#e1e3e4] pt-2">
                    <button
                      type="button"
                      onClick={() => setShowTechSpecs(!showTechSpecs)}
                      className="w-full py-3.5 flex items-center justify-between text-left hover:opacity-75 transition-opacity cursor-pointer"
                    >
                      <span className="text-sm font-medium text-[#000000] flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#5f5e61]" />
                        Technical Specifications
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#5f5e61] transition-transform ${showTechSpecs ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {showTechSpecs && (
                      <div className="pb-4 text-xs text-[#5f5e61] divide-y divide-[#e1e3e4]">
                        <div className="flex justify-between gap-4 py-2.5">
                          <span>Chip Type</span>
                          <span className="text-[#000000] font-medium font-mono text-right">NXP NTAG213 / NTAG216</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span>Operating Frequency</span>
                          <span className="text-[#000000] font-medium font-mono text-right">13.56 MHz (ISO 14443A)</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span>Compatibility</span>
                          <span className="text-[#000000] font-medium text-right">iPhone (iOS 13+) &amp; NFC Android</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span>Durability</span>
                          <span className="text-[#000000] font-medium text-right">IP68 Water-resistant</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: DELIVERY ADDRESS */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] block mb-1">
                      Step 02 · Logistics
                    </span>
                    <h2 className="text-2xl sm:text-[28px] font-medium tracking-[-0.02em] text-[#000000]">
                      Delivery Address
                    </h2>
                    <p className="text-sm text-[#5f5e61] mt-1">
                      Choose where you want your physical NFC smart card delivered.
                    </p>
                  </div>

                  {savedAddresses.length > 0 && !isAddingNewAddress && (
                    <button
                      type="button"
                      onClick={() => setShowAddressPicker(true)}
                      className="min-h-[44px] text-xs font-medium text-[#000000] hover:underline underline-offset-4 shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  )}
                </div>

                {savedAddresses.length > 0 && !isAddingNewAddress && selectedSavedAddress ? (
                  <div className="space-y-6">
                    <div className="py-5 border-y border-[#e1e3e4] space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-base font-medium text-[#000000] wrap-anywhere">
                            {selectedSavedAddress.recipientName}
                          </p>
                          <p className="text-xs text-[#5f5e61] mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span>{selectedSavedAddress.customLabel || selectedSavedAddress.label}</span>
                            {selectedSavedAddress.isDefault && (
                              <>
                                <span>&middot;</span>
                                <span className="text-[#000000] font-medium">Default</span>
                              </>
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleStartEditAddress(selectedSavedAddress)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-medium text-[#000000] hover:underline underline-offset-4 shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="text-sm text-[#191c1d] space-y-1 leading-relaxed wrap-anywhere">
                        <p>{selectedSavedAddress.addressLine1}</p>
                        {selectedSavedAddress.addressLine2 && <p>{selectedSavedAddress.addressLine2}</p>}
                        <p>
                          {selectedSavedAddress.city}, {selectedSavedAddress.state} –{' '}
                          <span className="font-medium text-[#000000]">{selectedSavedAddress.postalCode}</span>
                        </p>
                        <p className="text-xs text-[#5f5e61] pt-1 font-mono wrap-anywhere">
                          Phone: <span className="text-[#000000]">{selectedSavedAddress.phone}</span>
                        </p>
                      </div>

                      <div className="pt-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                        <button
                          type="button"
                          onClick={() => setShowAddressPicker(true)}
                          className="min-h-[44px] text-left text-xs font-medium text-[#000000] hover:underline underline-offset-4 cursor-pointer"
                        >
                          Select a different address
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddressForm({
                              fullName: sessionData?.user?.name || '',
                              phone: '',
                              email: sessionData?.user?.email || '',
                              whatsappNumber: '',
                              addressLine1: '',
                              addressLine2: '',
                              city: '',
                              stateName: '',
                              postalCode: '',
                              country: 'India',
                              deliveryInstructions: '',
                              label: 'Home',
                              customLabel: '',
                              isDefault: false,
                              saveForLater: true,
                            });
                            setEditingAddress(null);
                            setIsAddingNewAddress(true);
                          }}
                          className="min-h-[44px] text-left text-xs font-medium text-[#5f5e61] hover:text-[#000000] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#000000]" />
                          <span>Add new address</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-[#191c1d] block mb-2">
                        Courier instructions (optional)
                      </label>
                      <input
                        type="text"
                        value={orderDeliveryInstructions}
                        onChange={(e) => setOrderDeliveryInstructions(e.target.value)}
                        placeholder="e.g. Leave package with society guard, call before delivery..."
                        className="w-full px-4 py-3 text-base sm:text-sm bg-[#ffffff] border border-[#c7c6ca] rounded-xl text-[#000000] placeholder:text-[#858384] focus:outline-none focus:border-[#000000]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {savedAddresses.length > 0 && (
                      <div className="flex justify-between items-center pb-3 border-b border-[#e1e3e4]">
                        <span className="text-sm font-medium text-[#000000]">
                          {editingAddress ? 'Edit Address' : 'Enter New Delivery Address'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingNewAddress(false);
                            setEditingAddress(null);
                          }}
                          className="min-h-[40px] text-xs font-medium text-[#5f5e61] hover:text-[#000000] cursor-pointer"
                        >
                          Cancel &amp; Use Saved
                        </button>
                      </div>
                    )}

                    <AddressForm
                      values={addressForm}
                      onChange={handleAddressFieldChange}
                      fieldErrors={fieldErrors}
                      onClearError={(field) => {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next[field];
                          return next;
                        });
                      }}
                      showSaveOptions={Boolean(sessionData?.user)}
                      showInstructionsField={true}
                    />

                    {sessionData?.user && (
                      <div className="pt-3 flex items-center justify-end gap-3">
                        {savedAddresses.length > 0 && isAddingNewAddress && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingNewAddress(false);
                              setEditingAddress(null);
                            }}
                            className="min-h-[44px] px-5 py-2 rounded-full text-xs font-medium text-[#000000] bg-[#e7e8e9] hover:bg-[#e1e3e4] transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSaveNewAddress}
                          disabled={isSavingAddress}
                          className="min-h-[44px] px-6 py-2.5 rounded-full text-xs font-medium text-[#ffffff] bg-[#000000] hover:bg-[#1c1b1c] transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {isSavingAddress ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Saving Address...</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{editingAddress ? 'Update Address' : 'Save Address'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: REVIEW AND PAYMENT */}
            {currentStep === 3 && (
              <div className="space-y-8">
                <div className="min-w-0">
                  <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#5f5e61] block mb-1">
                    Step 03 · Payment
                  </span>
                  <h2 className="text-2xl sm:text-[28px] font-medium tracking-[-0.02em] text-[#000000]">
                    Payment method
                  </h2>
                  <p className="text-sm text-[#5f5e61] mt-1">
                    Review your shipping destination and choose your preferred payment method.
                  </p>
                </div>

                <div className="py-5 border-y border-[#e1e3e4] space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#5f5e61] flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#000000]" />
                      Shipping Destination
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(2)}
                      className="min-h-[40px] text-xs font-medium text-[#000000] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                  <div className="text-sm text-[#191c1d] leading-relaxed wrap-anywhere">
                    {savedAddresses.length > 0 && !isAddingNewAddress && selectedSavedAddress ? (
                      <>
                        <p className="font-medium text-[#000000]">{selectedSavedAddress.recipientName}</p>
                        <p>
                          {selectedSavedAddress.addressLine1}, {selectedSavedAddress.city},{' '}
                          {selectedSavedAddress.state} – {selectedSavedAddress.postalCode}
                        </p>
                        <p className="text-xs text-[#5f5e61] mt-1 font-mono">{selectedSavedAddress.phone}</p>
                      </>
                    ) : (
                      <>
                        <p className="font-medium text-[#000000]">{addressForm.fullName}</p>
                        <p>
                          {addressForm.addressLine1}, {addressForm.city}, {addressForm.stateName} –{' '}
                          {addressForm.postalCode}
                        </p>
                        <p className="text-xs text-[#5f5e61] mt-1 font-mono">{addressForm.phone}</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-medium uppercase tracking-[0.12em] text-[#5f5e61] block">
                    Select transaction mode
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        id: 'razorpay',
                        name: 'Pay Online',
                        desc: 'Instant UPI, Credit/Debit Cards, and Net Banking via Razorpay.',
                        icon: CreditCard,
                      },
                      {
                        id: 'cod',
                        name: 'Cash on Delivery',
                        desc: 'Pay with cash or UPI upon physical card delivery.',
                        icon: Wallet,
                      },
                    ].map((pm) => {
                      const isSel = paymentMethod === pm.id;
                      const Icon = pm.icon;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id as any)}
                          className={`p-5 rounded-2xl text-left transition-colors relative flex flex-col justify-between cursor-pointer ${isSel
                            ? 'bg-[#ffffff] ring-1 ring-[#000000]'
                            : 'bg-[#e7e8e9]/70 hover:bg-[#e7e8e9]'
                            }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Icon className="w-4 h-4 text-[#000000]" />
                                <h3 className="text-sm font-medium text-[#000000]">{pm.name}</h3>
                              </div>
                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors shrink-0 ${isSel
                                  ? 'bg-[#000000] text-[#ffffff]'
                                  : 'border border-[#77777b] bg-transparent'
                                  }`}
                              >
                                {isSel && <Check className="w-2.5 h-2.5 stroke-[3] text-[#ffffff]" />}
                              </div>
                            </div>
                            <p className="text-xs text-[#5f5e61] leading-relaxed">{pm.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 text-xs text-[#5f5e61] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1F7A4D] shrink-0" />
                  <span>100% Satisfaction Guarantee. Free replacement if card hardware is defective.</span>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Order Summary (Desktop ONLY — hidden on mobile <1024px) */}
          <div className="hidden lg:block lg:col-span-5 xl:col-span-4 min-w-0">
            <div className="bg-[#ffffff] rounded-[24px] p-5 space-y-4 sticky top-24">
              <h3 className="text-sm font-medium text-[#000000] flex items-center gap-2 pb-3 border-b border-[#e1e3e4]">
                <ShoppingBag className="w-4 h-4 text-[#000000]" />
                Order Summary
              </h3>

              <div className="space-y-3 pb-4 border-b border-[#e1e3e4]">
                <div className="flex justify-between items-start gap-3 text-xs">
                  <div className="flex items-start gap-3 min-w-0">
                    {cardDesign && resolvedDesignTheme && (
                      <NfcCardArtwork
                        side="front"
                        design={cardDesign}
                        variant={resolvedDesignTheme}
                        size="xs"
                        className="shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-[#000000] wrap-anywhere">
                        {getProductName(cardMaterial)}
                      </p>
                      <p className="text-[11px] text-[#5f5e61] mt-0.5">
                        {isPricingLoading ? (
                          <span className="inline-block h-3 w-14 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                        ) : isPricingError || unitPrice === null ? (
                          <span className="text-[#ba1a1a]">Price unavailable</span>
                        ) : (
                          <>₹{unitPrice.toLocaleString('en-IN')} per card</>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="font-medium text-[#000000] tabular-nums shrink-0">
                    {isPricingLoading ? (
                      <span className="inline-block h-4 w-14 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                    ) : isPricingError ? (
                      '—'
                    ) : (
                      `₹${subtotal.toLocaleString('en-IN')}`
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[#5f5e61]">Quantity:</span>
                  <div className="inline-flex items-center gap-2 bg-[#f3f4f5] rounded-full p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-7 h-7 rounded-full hover:bg-[#ffffff] text-[#000000] flex items-center justify-center font-medium text-xs transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-5 text-center font-medium text-xs text-[#000000] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                      aria-label="Increase quantity"
                      className="w-7 h-7 rounded-full hover:bg-[#ffffff] text-[#000000] flex items-center justify-center font-medium text-xs transition-colors cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Coupon Code Input */}
              <div className="py-3 border-b border-[#e1e3e4] space-y-2">
                <label htmlFor="checkout-coupon-input" className="text-xs font-medium text-[#000000] flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[#5f5e61]" />
                  <span>Promo / Coupon Code</span>
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#f3f4f5] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#1F7A4D]">
                        {appliedCoupon.code}
                      </span>
                      <p className="text-[11px] text-[#1F7A4D] mt-0.5">
                        {appliedCoupon.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      aria-label="Remove coupon"
                      className="text-xs font-medium text-[#5f5e61] hover:text-[#000000] px-2 py-1 rounded cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      id="checkout-coupon-input"
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        if (couponError) setCouponError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyCoupon();
                        }
                      }}
                      placeholder="Enter coupon code"
                      className="flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase bg-[#ffffff] border border-[#e1e3e4] rounded-lg focus:outline-none focus:border-[#000000]"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      disabled={isValidatingCoupon || !couponInput.trim()}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#000000] text-[#ffffff] hover:bg-[#1c1b1c] disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {isValidatingCoupon ? 'Applying...' : 'Apply'}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-[11px] text-[#ba1a1a]" role="alert">
                    {couponError}
                  </p>
                )}
              </div>

              {isPricingError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 flex items-center justify-between gap-2">
                  <span>
                    {!resolvedProductId
                      ? 'No product selected. Please choose a card.'
                      : isProductOutOfStock || isVariantInactive
                        ? 'Out of stock'
                        : isVariantInvalid
                          ? 'Select a variant'
                          : isAmountBelowMinimum
                            ? 'Order amount must be at least ₹1.'
                            : 'Unable to load authoritative pricing.'}
                  </span>
                  {isProductSelectionInvalid ? (
                    <button
                      type="button"
                      onClick={() => navigate('/nfc-cards')}
                      className="font-semibold underline shrink-0 cursor-pointer"
                    >
                      Choose Card
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={retryPricing}
                      className="font-semibold underline shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-2.5 text-xs text-[#5f5e61]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="text-[#000000] font-medium tabular-nums">
                    {isPricingLoading ? (
                      <span className="inline-block h-4 w-14 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                    ) : isPricingError ? (
                      '—'
                    ) : (
                      `₹${subtotal.toLocaleString('en-IN')}`
                    )}
                  </span>
                </div>
                {appliedCoupon && discountAmount > 0 && isPricingReady && (
                  <div className="flex justify-between text-[#1F7A4D]">
                    <span>
                      Discount ({appliedCoupon.code}
                      {appliedCoupon.discountType === 'PERCENTAGE'
                        ? ` · ${appliedCoupon.discountValue}%`
                        : ''}
                      )
                    </span>
                    <span className="font-medium tabular-nums">
                      -₹{discountAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <span>Shipping &amp; Delivery</span>
                    {isPricingReady && shippingCost === 0 && (
                      <span className="text-[10px] font-medium text-[#1F7A4D]">FREE DELIVERY</span>
                    )}
                  </span>
                  <span className={isPricingReady && shippingCost === 0 ? 'text-[#1F7A4D] font-medium tabular-nums' : 'text-[#000000] font-medium tabular-nums'}>
                    {isPricingLoading ? (
                      <span className="inline-block h-4 w-14 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                    ) : isPricingError ? (
                      '—'
                    ) : shippingCost === 0 ? (
                      'FREE (₹0)'
                    ) : (
                      `₹${shippingCost.toLocaleString('en-IN')}`
                    )}
                  </span>
                </div>
                {gstEnabled && (
                  <div className="flex justify-between">
                    <span>
                      {taxLabel} ({gstRate}%{taxMethod === 'inclusive' ? ' incl.' : ''})
                    </span>
                    <span className="text-[#000000] font-medium tabular-nums">
                      {isPricingLoading ? (
                        <span className="inline-block h-4 w-12 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                      ) : isPricingError ? (
                        '—'
                      ) : (
                        `₹${taxAmount.toLocaleString('en-IN')}`
                      )}
                    </span>
                  </div>
                )}
                <div className="pt-3 border-t border-[#e1e3e4] flex justify-between items-baseline text-sm font-medium text-[#000000]">
                  <span>Total Payable</span>
                  <span className="text-xl font-medium text-[#000000] tabular-nums">
                    {isPricingLoading ? (
                      <span className="inline-block h-6 w-20 rounded bg-[#e7e8e9] animate-pulse align-middle" aria-label="Loading total" />
                    ) : isPricingError ? (
                      '—'
                    ) : (
                      `₹${totalAmount.toLocaleString('en-IN')}`
                    )}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2.5">
                {currentStep < 3 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={isPricingLoading || isPricingError || !isPricingReady}
                    className="w-full min-h-[48px] py-3 px-6 rounded-full font-medium text-sm bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isPricingLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading card details...</span>
                      </>
                    ) : (
                      <>
                        <span>{`Proceed to ${STEPS[currentStep].label}`}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={isSubmittingOrder}
                    className="w-full min-h-[48px] py-3 px-6 rounded-full font-medium text-sm bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmittingOrder ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Processing Order...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {paymentMethod === 'cod'
                            ? `Place Order · ₹${formattedTotal}`
                            : `Pay ₹${formattedTotal}`}
                        </span>
                      </>
                    )}
                  </button>
                )}

                {currentStep > 1 && (
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-full font-medium text-xs text-[#000000] bg-[#e7e8e9] hover:bg-[#e1e3e4] transition-colors cursor-pointer"
                  >
                    Back to {STEPS[currentStep - 2].label}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Bottom Total Bar + Expandable Sheet */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#f8f9fa]/95 backdrop-blur-md border-t border-[#e1e3e4] pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {isMobileSummaryOpen && (
          <div className="px-[clamp(16px,4vw,32px)] py-4 border-b border-[#e1e3e4] bg-[#f3f4f5] space-y-2.5 text-xs text-[#5f5e61]">
            <div className="flex justify-between items-center font-medium text-[#000000] pb-2 border-b border-[#e1e3e4] gap-3">
              <span className="wrap-anywhere">{getProductName(cardMaterial)}</span>
              <span className="tabular-nums shrink-0">₹{subtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span>Quantity:</span>
              <div className="inline-flex items-center gap-2 bg-[#e7e8e9] rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                  className="w-7 h-7 rounded-full bg-[#ffffff] text-[#000000] flex items-center justify-center font-medium text-xs disabled:opacity-40 cursor-pointer"
                >
                  −
                </button>
                <span className="w-5 text-center font-medium text-xs text-[#000000] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                  aria-label="Increase quantity"
                  className="w-7 h-7 rounded-full bg-[#ffffff] text-[#000000] flex items-center justify-center font-medium text-xs cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
            <div className="flex gap-2 pb-1">
              {appliedCoupon ? (
                <div className="flex-1 flex items-center justify-between gap-2 rounded-lg bg-[#ffffff] px-2.5 py-1.5 text-xs border border-[#e1e3e4]">
                  <span className="font-mono font-semibold text-[#1F7A4D]">
                    {appliedCoupon.code} (-₹{discountAmount.toLocaleString('en-IN')})
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="text-[11px] font-medium text-[#5f5e61] hover:text-[#000000]"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value.toUpperCase());
                      if (couponError) setCouponError(null);
                    }}
                    placeholder="Coupon code"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono uppercase bg-[#ffffff] border border-[#e1e3e4] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCoupon()}
                    disabled={isValidatingCoupon || !couponInput.trim()}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#000000] text-[#ffffff] disabled:opacity-40"
                  >
                    {isValidatingCoupon ? '...' : 'Apply'}
                  </button>
                </>
              )}
            </div>
            {couponError && <p className="text-[11px] text-[#ba1a1a]">{couponError}</p>}
            {appliedCoupon && discountAmount > 0 && (
              <div className="flex justify-between text-[#1F7A4D]">
                <span>Discount ({appliedCoupon.code})</span>
                <span className="font-medium tabular-nums">-₹{discountAmount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-1.5">
                <span>Shipping &amp; Delivery</span>
                {isPricingReady && shippingCost === 0 && (
                  <span className="text-[10px] font-medium text-[#1F7A4D]">FREE DELIVERY</span>
                )}
              </span>
              <span className={isPricingReady && shippingCost === 0 ? 'text-[#1F7A4D] font-medium tabular-nums' : 'text-[#000000] tabular-nums'}>
                {isPricingLoading ? (
                  <span className="inline-block h-4 w-14 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                ) : isPricingError ? (
                  '—'
                ) : shippingCost === 0 ? (
                  'FREE (₹0)'
                ) : (
                  `₹${shippingCost.toLocaleString('en-IN')}`
                )}
              </span>
            </div>
            {gstEnabled && (
              <div className="flex justify-between">
                <span>{taxLabel} ({gstRate}%)</span>
                <span className="text-[#000000] tabular-nums">
                  {isPricingLoading ? '...' : isPricingError ? '—' : `₹${taxAmount.toLocaleString('en-IN')}`}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="px-[clamp(16px,4vw,32px)] py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSummaryOpen(!isMobileSummaryOpen)}
              className="flex items-center gap-1 text-[11px] text-[#5f5e61] font-medium hover:text-[#000000] cursor-pointer"
            >
              <span>Total Payable</span>
              {isMobileSummaryOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-lg font-medium text-[#000000] tabular-nums">
                {isPricingLoading ? (
                  <span className="inline-block h-5 w-16 rounded bg-[#e7e8e9] animate-pulse align-middle" />
                ) : isPricingError ? (
                  '—'
                ) : (
                  `₹${totalAmount.toLocaleString('en-IN')}`
                )}
              </span>
              <span className="text-[10px] text-[#5f5e61]">
                {shippingCost === 0 ? '(Free ship + GST)' : '(Incl. ship + GST)'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={handlePrevStep}
                className="w-11 h-11 rounded-full bg-[#e7e8e9] text-[#000000] hover:bg-[#e1e3e4] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Previous step"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                disabled={isPricingLoading || isPricingError || !isPricingReady}
                className="min-h-[44px] py-2.5 px-6 rounded-full font-medium text-sm bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isPricingLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={isSubmittingOrder}
                className="min-h-[44px] py-2.5 px-6 rounded-full font-medium text-sm bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingOrder ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>
                    {paymentMethod === 'cod'
                      ? `Place Order · ₹${formattedTotal}`
                      : `Pay ₹${formattedTotal}`}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Choose Address Modal / Mobile Bottom Sheet */}
      <UserModal
        open={showAddressPicker}
        onClose={() => setShowAddressPicker(false)}
        title="Choose address"
        subtitle="Select delivery destination for this shipment"
      >
        <SavedAddressesList
          addresses={savedAddresses}
          selectedId={selectedAddressId}
          onSelect={(addr) => {
            setSelectedAddressId(addr.id);
            setShowAddressPicker(false);
          }}
          onAddNew={() => {
            setAddressForm({
              fullName: sessionData?.user?.name || '',
              phone: '',
              email: sessionData?.user?.email || '',
              whatsappNumber: '',
              addressLine1: '',
              addressLine2: '',
              city: '',
              stateName: '',
              postalCode: '',
              country: 'India',
              deliveryInstructions: '',
              label: 'Home',
              customLabel: '',
              isDefault: false,
              saveForLater: true,
            });
            setEditingAddress(null);
            setIsAddingNewAddress(true);
            setShowAddressPicker(false);
          }}
          onEdit={(addr) => handleStartEditAddress(addr)}
          onDelete={(id) => handleDeleteAddress(id)}
          onSetDefault={(id) => handleSetDefaultAddress(id)}
        />
      </UserModal>

      {/* Authentication Required Modal / Bottom Sheet */}
      <UserModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        title="Sign in to complete your order"
        subtitle="Your customized card design and delivery address are preserved."
      >
        <div className="flex flex-col gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              const redirect = encodeURIComponent(window.location.pathname + window.location.search);
              navigate(`/login?redirect=${redirect}`);
            }}
            className="w-full min-h-[48px] py-3 px-6 rounded-full bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] font-medium text-sm transition-colors cursor-pointer"
          >
            Sign in to my account
          </button>
          <button
            type="button"
            onClick={() => {
              const redirect = encodeURIComponent(window.location.pathname + window.location.search);
              navigate(`/register?redirect=${redirect}`);
            }}
            className="w-full min-h-[44px] py-2.5 px-6 rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] font-medium text-sm transition-colors cursor-pointer"
          >
            Create a new account
          </button>
        </div>
      </UserModal>

      <PaymentProcessingOverlay
        state={paymentUiState}
        orderNumber={pendingOrderMeta?.orderNumber}
        amountInr={pendingOrderMeta?.amountInr}
        errorMessage={paymentOverlayError}
        onRetryPayment={() => void handleRetryPayment()}
        onCheckStatus={() => {
          if (pendingOrderMeta?.orderId) {
            setPaymentUiState('VERIFYING_PAYMENT');
            void checkAuthoritativeStatus(pendingOrderMeta.orderId).then((st) => {
              if (st === 'PROCESSING' || st === 'ERROR') {
                startPaymentPolling(pendingOrderMeta.orderId);
              }
            });
          }
        }}
        onReturnToCheckout={() => {
          stopPaymentPolling();
          clearPendingPayment();
          setPaymentUiState('IDLE');
          setPaymentOverlayError(null);
          setIsSubmittingOrder(false);
        }}
      />
    </div>
  );
}
