export type CardMaterial = 'pvc' | 'metal' | 'wood' | 'matte';
export type CardSurface = 'black' | 'white' | 'silver' | 'gold' | 'rose-gold';
export type CardTemplateStyle = 'executive-minimal' | 'signature-identity';
export type CardCasing = 'uppercase' | 'title';
export type CardSpacing = 'normal' | 'wide' | 'ultra';
export type CardFoilFinish = 'gold' | 'silver' | 'dark' | 'white' | 'rose-gold';

export interface VariantTheme {
  id: string;
  material: CardMaterial;
  surface: CardSurface;
  label: string;
  background: string;
  primaryText: string;
  secondaryText: string;
  accent: string;
  borderColor: string;
  qrColor: string;
  defaultFoil: CardFoilFinish;
}

export interface CardDesignFront {
  template: CardTemplateStyle;
  fontFamily: string;
  casing: CardCasing;
  spacing: CardSpacing;
  foil: CardFoilFinish;
  textColor?: string;
  name: string;
  title: string;
  extra: string;
}

export interface CardDesignBack {
  qr: {
    enabled: boolean;
    data: string;
    position: 'center';
    size: number;
  };
  logo: {
    url: string | null;
    publicId: string | null;
    position: 'none' | 'top-left' | 'bottom-center';
    scale: number;
  };
}

export interface CardDesign {
  id?: string;
  productId: string;
  variantId: string;
  material: CardMaterial;
  surface: CardSurface;
  front: CardDesignFront;
  back: CardDesignBack;
  updatedAt?: string;
}

export const STUDIO_CARD_FONTS = [
  {
    id: 'inter',
    name: 'Inter',
    category: 'Swiss Minimalist',
    tag: 'minimal' as const,
    description: 'Ultra-clean, crisp, and neutral neo-grotesque. The gold standard of modern minimal design.',
    family: "'Inter', sans-serif",
  },
  {
    id: 'outfit',
    name: 'Outfit',
    category: 'Geometric Minimal',
    tag: 'minimal' as const,
    description: 'Contemporary, airy geometric curves designed for modern brand identities.',
    family: "'Outfit', sans-serif",
  },
  {
    id: 'space-grotesk',
    name: 'Space Grotesk',
    category: 'Tech Minimalist',
    tag: 'minimal' as const,
    description: 'Cool futuristic tech aesthetic with distinctive monospace proportions.',
    family: "'Space Grotesk', sans-serif",
  },
  {
    id: 'jakarta',
    name: 'Plus Jakarta Sans',
    category: 'Modern Corporate',
    tag: 'minimal' as const,
    description: 'Refined, high-legibility contemporary sans preferred by startup founders.',
    family: "'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'montserrat',
    name: 'Montserrat',
    category: 'Architect Geometric',
    tag: 'minimal' as const,
    description: 'Generously tracked geometric capitals for architect and designer cards.',
    family: "'Montserrat', sans-serif",
  },
  {
    id: 'dm-sans',
    name: 'DM Sans',
    category: 'Editorial Minimal',
    tag: 'minimal' as const,
    description: 'Low-contrast geometric sans ideal for sleek executive business cards.',
    family: "'DM Sans', sans-serif",
  },
  {
    id: 'cinzel',
    name: 'Cinzel',
    category: 'Imperial Serif',
    tag: 'classic' as const,
    description: 'Symmetrical Roman inscriptional luxury, favored by heritage brands.',
    family: "'Cinzel', serif",
  },
  {
    id: 'bodoni',
    name: 'Bodoni Moda',
    category: 'Vogue Haute Couture',
    tag: 'classic' as const,
    description: 'High-contrast Didone serif popular in fashion and luxury architecture.',
    family: "'Bodoni Moda', serif",
  },
] as const;

export const VARIANT_THEME: Record<'pvc' | 'metal', Partial<Record<CardSurface, VariantTheme>>> = {
  pvc: {
    black: {
      id: 'var_pvc_black',
      material: 'pvc',
      surface: 'black',
      label: 'PVC NFC Card — Black',
      background: '#000000',
      primaryText: '#FFFFFF',
      secondaryText: '#D4AF37',
      accent: '#D4AF37',
      borderColor: '#27272A',
      qrColor: '#FFFFFF',
      defaultFoil: 'gold',
    },
    white: {
      id: 'var_pvc_white',
      material: 'pvc',
      surface: 'white',
      label: 'PVC NFC Card — White',
      background: '#FFFFFF',
      primaryText: '#111827',
      secondaryText: '#374151',
      accent: '#111827',
      borderColor: '#E5E7EB',
      qrColor: '#111827',
      defaultFoil: 'dark',
    },
  },
  metal: {
    black: {
      id: 'var_metal_black',
      material: 'metal',
      surface: 'black',
      label: 'Metal NFC Card — Black',
      background: '#000000',
      primaryText: '#FFFFFF',
      secondaryText: '#D4D4D8',
      accent: '#D4AF37',
      borderColor: '#27272A',
      qrColor: '#D4AF37',
      defaultFoil: 'gold',
    },
    silver: {
      id: 'var_metal_silver',
      material: 'metal',
      surface: 'silver',
      label: 'Metal NFC Card — Silver',
      background: '#C0C0C0',
      primaryText: '#111111',
      secondaryText: '#374151',
      accent: '#4B5563',
      borderColor: '#9CA3AF',
      qrColor: '#111111',
      defaultFoil: 'silver',
    },
    gold: {
      id: 'var_metal_gold',
      material: 'metal',
      surface: 'gold',
      label: 'Metal NFC Card — Gold',
      background: '#D4AF37',
      primaryText: '#111111',
      secondaryText: '#292524',
      accent: '#78350F',
      borderColor: '#A16207',
      qrColor: '#111111',
      defaultFoil: 'gold',
    },
    'rose-gold': {
      id: 'var_metal_rose_gold',
      material: 'metal',
      surface: 'rose-gold',
      label: 'Metal NFC Card — Rose Gold',
      background: '#B76E79',
      primaryText: '#FFFFFF',
      secondaryText: '#FFF1F2',
      accent: '#4C0519',
      borderColor: '#9F525E',
      qrColor: '#FFFFFF',
      defaultFoil: 'rose-gold',
    },
  },
};

export const ALL_VARIANT_THEMES: VariantTheme[] = [
  VARIANT_THEME.pvc.black!,
  VARIANT_THEME.pvc.white!,
  VARIANT_THEME.metal.black!,
  VARIANT_THEME.metal.silver!,
  VARIANT_THEME.metal.gold!,
  VARIANT_THEME.metal['rose-gold']!,
];

export const FOIL_ACCENT_HEX: Record<CardFoilFinish, string> = {
  gold: '#D4AF37',
  silver: '#6B7280',
  dark: '#111827',
  white: '#FFFFFF',
  'rose-gold': '#4C0519',
};

export const STUDIO_DEFAULT_FRONT: CardDesignFront = {
  template: 'executive-minimal',
  fontFamily: STUDIO_CARD_FONTS[0].family,
  casing: 'uppercase',
  spacing: 'wide',
  foil: 'gold',
  name: 'ALEX VANCE',
  title: 'FOUNDER & MANAGING DIRECTOR',
  extra: '+91 98765 43210',
};

export function buildCardQrUrl(name: string): string {
  const cleanSlug =
    String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'profile';
  return `https://taptch.com/${cleanSlug}`;
}

export function resolveVariantTheme(input: {
  productId?: string | null;
  variantId?: string | null;
  material?: string | null;
  surface?: string | null;
  themeConfig?: Partial<VariantTheme> | null;
}): VariantTheme | null {
  if (input.themeConfig?.background && input.themeConfig?.primaryText) {
    const inferredSurface: CardSurface =
      (input.surface as CardSurface) ||
      (input.themeConfig.background.toUpperCase() === '#FFFFFF' ? 'white' : 'black');
    const inferredMaterial: CardMaterial = (input.material as CardMaterial) || 'pvc';
    return {
      id: input.variantId || `var_${inferredMaterial}_${inferredSurface}`,
      material: inferredMaterial,
      surface: inferredSurface,
      label: input.themeConfig.label || `${inferredMaterial.toUpperCase()} — ${inferredSurface}`,
      background: input.themeConfig.background,
      primaryText: input.themeConfig.primaryText,
      secondaryText: input.themeConfig.secondaryText || input.themeConfig.primaryText,
      accent: input.themeConfig.accent || input.themeConfig.primaryText,
      borderColor: input.themeConfig.borderColor || '#E5E7EB',
      qrColor: input.themeConfig.qrColor || input.themeConfig.primaryText,
      defaultFoil: input.themeConfig.defaultFoil || 'dark',
    };
  }

  const byId = [...ALL_VARIANT_THEMES].find(
    (t) =>
      t.id === input.variantId ||
      t.id.replace(/^var_/, 'prod_') === input.productId ||
      t.id === input.productId,
  );
  if (byId) return byId;

  const mat = String(input.material || '').toLowerCase();
  const surf = String(input.surface || '').toLowerCase().replace(/_/g, '-');
  if ((mat === 'pvc' || mat === 'metal') && surf && VARIANT_THEME[mat][surf as CardSurface]) {
    return VARIANT_THEME[mat][surf as CardSurface]!;
  }

  const idHint = `${input.productId || ''} ${input.variantId || ''}`.toLowerCase();
  if (idHint.includes('rose')) return VARIANT_THEME.metal['rose-gold']!;
  if (idHint.includes('gold')) return VARIANT_THEME.metal.gold!;
  if (idHint.includes('silver')) return VARIANT_THEME.metal.silver!;
  if (idHint.includes('white')) return VARIANT_THEME.pvc.white!;
  if (idHint.includes('metal')) return VARIANT_THEME.metal.black!;
  if (idHint.includes('pvc') || idHint.includes('black') || idHint.includes('matte')) {
    return VARIANT_THEME.pvc.black!;
  }

  return null;
}

export function createDefaultCardDesign(input: {
  productId: string;
  variantId?: string | null;
  material?: string | null;
  surface?: string | null;
  themeConfig?: Partial<VariantTheme> | null;
}): CardDesign | null {
  const theme = resolveVariantTheme(input);
  if (!theme) return null;
  const name = STUDIO_DEFAULT_FRONT.name;
  return {
    productId: input.productId,
    variantId: input.variantId || theme.id,
    material: theme.material,
    surface: theme.surface,
    front: {
      ...STUDIO_DEFAULT_FRONT,
      foil: theme.defaultFoil,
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
  };
}

export const CARD_DRAFT_KEY_PREFIX = 'taptch_card_draft_';
export const CHECKOUT_DRAFT_KEY = 'taptch_checkout_design_draft';

export function generateDraftId(): string {
  return `drf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function saveCardDesignDraft(design: CardDesign, explicitDraftId?: string): { draftId: string; design: CardDesign } {
  const draftId = explicitDraftId || design.id || generateDraftId();
  const normalized: CardDesign = {
    ...design,
    id: draftId,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(`${CARD_DRAFT_KEY_PREFIX}${draftId}`, JSON.stringify(normalized));
      window.localStorage.setItem(`taptch_simple_card_draft_${normalized.productId}`, JSON.stringify(normalized));
      window.localStorage.setItem('taptch_simple_card_draft', JSON.stringify(normalized));
      window.localStorage.setItem(
        CHECKOUT_DRAFT_KEY,
        JSON.stringify({
          draftId,
          design: normalized,
          productId: normalized.productId,
          variantId: normalized.variantId,
          material: normalized.material,
          surface: normalized.surface,
          simpleCard: {
            name: normalized.front.name,
            title: normalized.front.title,
            extra: normalized.front.extra,
            surface: normalized.surface,
            finish: normalized.front.foil,
            style: normalized.front.template,
            fontFamily: normalized.front.fontFamily,
            casing: normalized.front.casing,
            spacing: normalized.front.spacing,
            variantId: normalized.variantId,
          },
          capturedAt: normalized.updatedAt,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  return { draftId, design: normalized };
}

export function loadCardDesignDraft(draftId: string): CardDesign | null {
  if (!draftId || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${CARD_DRAFT_KEY_PREFIX}${draftId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.front && parsed.back && parsed.productId) {
      return parsed as CardDesign;
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeLegacySimpleDraft(raw: any): CardDesign | null {
  if (!raw) return null;
  if (raw.front && raw.back && raw.productId) {
    return raw as CardDesign;
  }
  if (raw.design?.front && raw.design?.back) {
    return raw.design as CardDesign;
  }

  const sc = raw.simpleCard || raw;
  const productId = raw.productId || sc.productId;
  if (!productId) return null;

  const theme = resolveVariantTheme({
    productId,
    variantId: raw.variantId || sc.variantId,
    material: raw.material || sc.material,
    surface: raw.surface || sc.surface,
    themeConfig: raw.themeConfig,
  });
  if (!theme) return null;

  const name = typeof sc.name === 'string' ? sc.name : STUDIO_DEFAULT_FRONT.name;
  return {
    id: raw.draftId || raw.id,
    productId,
    variantId: raw.variantId || sc.variantId || theme.id,
    material: theme.material,
    surface: theme.surface,
    front: {
      template: sc.style === 'signature-identity' ? 'signature-identity' : 'executive-minimal',
      fontFamily: typeof sc.fontFamily === 'string' ? sc.fontFamily : STUDIO_DEFAULT_FRONT.fontFamily,
      casing: sc.casing === 'title' ? 'title' : 'uppercase',
      spacing: sc.spacing === 'normal' || sc.spacing === 'ultra' ? sc.spacing : 'wide',
      foil: (sc.finish as CardFoilFinish) || theme.defaultFoil,
      name,
      title: typeof sc.title === 'string' ? sc.title : STUDIO_DEFAULT_FRONT.title,
      extra: typeof sc.extra === 'string' ? sc.extra : '',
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
  };
}

export function parseLegacyQueryToCardDesign(params: URLSearchParams): CardDesign | null {
  const productId = params.get('productId');
  const name = params.get('name');
  if (!productId && !name) return null;

  const resolvedProductId = productId || 'prod_pvc_black';
  const theme = resolveVariantTheme({
    productId: resolvedProductId,
    variantId: params.get('variantId'),
    material: params.get('material'),
    surface: params.get('surface'),
  });
  if (!theme) return null;

  const styleParam = params.get('style');
  const finishParam = params.get('finish') as CardFoilFinish | null;
  const casingParam = params.get('casing');
  const spacingParam = params.get('spacing');
  const fontParam = params.get('fontFamily');
  const resolvedName = name ?? STUDIO_DEFAULT_FRONT.name;

  return {
    productId: resolvedProductId,
    variantId: params.get('variantId') || theme.id,
    material: theme.material,
    surface: theme.surface,
    front: {
      template: styleParam === 'signature-identity' ? 'signature-identity' : 'executive-minimal',
      fontFamily: fontParam || STUDIO_DEFAULT_FRONT.fontFamily,
      casing: casingParam === 'title' ? 'title' : 'uppercase',
      spacing: spacingParam === 'normal' || spacingParam === 'ultra' ? spacingParam : 'wide',
      foil: finishParam || theme.defaultFoil,
      name: resolvedName,
      title: params.get('title') ?? STUDIO_DEFAULT_FRONT.title,
      extra: params.get('extra') ?? '',
    },
    back: {
      qr: {
        enabled: true,
        data: buildCardQrUrl(resolvedName),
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
  };
}

export function parseOrderSnapshotToCardDesign(source: any): CardDesign | null {
  if (!source) return null;
  const rawJson = source.designSnapshotJson ?? source.designSnapshot ?? source.customDesign;
  let parsed = rawJson;
  if (typeof rawJson === 'string') {
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      parsed = null;
    }
  }

  const fromSnapshot = normalizeLegacySimpleDraft(parsed);
  if (fromSnapshot) return fromSnapshot;

  // Fallback for order items with top-level product/variant metadata
  if (source.productId || source.cardMaterial || source.variantId) {
    return createDefaultCardDesign({
      productId: source.productId || `prod_${source.cardMaterial || 'pvc'}_black`,
      variantId: source.variantId,
      material: source.cardMaterial || source.material,
      surface: source.cardColor || source.surface,
    });
  }

  return null;
}

/**
 * Strict parser for order snapshots that NEVER invents a default placeholder card
 * when an order item has no saved design data.
 */
export function parseSavedOrderSnapshotToCardDesign(source: any): CardDesign | null {
  if (!source) return null;
  const rawJson =
    source.designSnapshotJson ??
    source.designSnapshot ??
    source.customDesign ??
    source.frontCanvasJson;

  let parsed = rawJson;
  if (typeof rawJson === 'string') {
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      parsed = null;
    }
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (!obj.front && !obj.simpleCard && typeof obj.frontCanvasJson === 'string' && obj.frontCanvasJson.trim().length > 2) {
      try {
        const inner = JSON.parse(obj.frontCanvasJson);
        if (inner && typeof inner === 'object') {
          const innerDesign = normalizeLegacySimpleDraft(inner);
          if (innerDesign) return innerDesign;
        }
      } catch {
        // Ignore invalid inner frontCanvasJson
      }
    }
    const hasRealContent = Boolean(
      obj.front ||
        obj.simpleCard ||
        (typeof obj.frontCanvasJson === 'string' && obj.frontCanvasJson.trim().length > 2) ||
        (typeof obj.cardName === 'string' && obj.cardName.trim().length > 0),
    );
    if (!hasRealContent) return null;
  } else {
    return null;
  }

  return normalizeLegacySimpleDraft(parsed);
}
