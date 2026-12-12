export interface EnteredFieldItem {
  key: string;
  label: string;
  value: string;
}

export interface DesignAssetItem {
  kind: 'logo' | 'image' | 'front_preview' | 'back_preview';
  label: string;
  url: string;
  publicId: string | null;
}

export interface OrderItemDesignSnapshotDto {
  designId: string | null;
  name: string | null;
  material: string | null;
  surface: string | null;
  finish: string | null;
  color: string | null;
  colorName: string | null;
  template: string | null;
  fontFamily: string | null;
  casing: string | null;
  spacing: string | null;
  hasBackSide: boolean;
  frontCanvasJson: string | null;
  backCanvasJson: string | null;
  capturedAt: string | null;
  updatedAt: string | null;
}

export interface ExtractedOrderItemDesign {
  hasSavedDesign: boolean;
  designSnapshot: OrderItemDesignSnapshotDto | null;
  enteredFields: EnteredFieldItem[];
  assets: DesignAssetItem[];
}

const DEFAULT_PLACEHOLDER_PREVIEW = '/branding/cards/default-card-preview.png';

function tryParseJson(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '{}' || trimmed === 'null') return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function asNonEmptyString(val: unknown, maxLen = 500): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function sanitizeAssetUrl(raw: unknown): string | null {
  const str = asNonEmptyString(raw, 2048);
  if (!str) return null;
  if (str === DEFAULT_PLACEHOLDER_PREVIEW) return null;
  const lower = str.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('/') ||
    lower.startsWith('data:image/')
  ) {
    return str;
  }
  return null;
}

export function hasRealDesignSnapshotJson(rawJson: string | null | undefined): boolean {
  const obj = tryParseJson(rawJson);
  if (!obj) return false;
  if (obj.front && typeof obj.front === 'object') return true;
  if (obj.simpleCard && typeof obj.simpleCard === 'object') return true;
  if (typeof obj.frontCanvasJson === 'string' && obj.frontCanvasJson.trim().length > 2) {
    const inner = tryParseJson(obj.frontCanvasJson);
    if (inner) return true;
  }
  if (typeof obj.backCanvasJson === 'string' && obj.backCanvasJson.trim().length > 2) {
    const inner = tryParseJson(obj.backCanvasJson);
    if (inner) return true;
  }
  if (asNonEmptyString(obj.cardName)) return true;
  return false;
}

function pushField(
  list: EnteredFieldItem[],
  seen: Set<string>,
  key: string,
  label: string,
  rawVal: unknown,
) {
  const val = asNonEmptyString(rawVal);
  if (!val) return;
  const dedupeKey = `${key}:${val}`;
  if (seen.has(dedupeKey)) return;
  seen.add(dedupeKey);
  list.push({ key, label, value: val });
}

function pushAsset(
  list: DesignAssetItem[],
  seenUrls: Set<string>,
  kind: DesignAssetItem['kind'],
  label: string,
  rawUrl: unknown,
  publicId: string | null = null,
) {
  const url = sanitizeAssetUrl(rawUrl);
  if (!url || seenUrls.has(url)) return;
  seenUrls.add(url);
  list.push({ kind, label, url, publicId });
}

export function extractOrderItemDesign(params: {
  orderItem: {
    designId?: string | null;
    designSnapshotJson?: string | null;
    designPreviewUrl?: string | null;
    backPreviewUrl?: string | null;
    previewFrontUrl?: string | null;
    previewBackUrl?: string | null;
    variantName?: string | null;
  };
  linkedDesign?: {
    id: string;
    name: string;
    productId: string;
    templateId: string | null;
    variantId: string | null;
    frontCanvasJson: string;
    backCanvasJson: string | null;
    previewUrl: string | null;
    backPreviewUrl: string | null;
    previewFrontUrl: string | null;
    previewBackUrl: string | null;
    updatedAt: Date;
  } | null;
  product?: {
    material?: string | null;
    colorName?: string | null;
    color?: string | null;
    finish?: string | null;
  } | null;
  orderMaterial?: string | null;
}): ExtractedOrderItemDesign {
  const { orderItem, linkedDesign, product, orderMaterial } = params;

  const snapObj = tryParseJson(orderItem.designSnapshotJson);
  const snapHasReal = hasRealDesignSnapshotJson(orderItem.designSnapshotJson);

  // Use immutable snapshot if it has real design data; otherwise fall back to linkedDesign (for legacy orders)
  const effectiveFrontJsonStr = snapHasReal
    ? (typeof snapObj?.frontCanvasJson === 'string'
        ? snapObj.frontCanvasJson
        : snapObj?.front || snapObj?.simpleCard
          ? JSON.stringify(snapObj)
          : null)
    : linkedDesign?.frontCanvasJson || null;

  const effectiveBackJsonStr = snapHasReal
    ? (typeof snapObj?.backCanvasJson === 'string' ? snapObj.backCanvasJson : null)
    : linkedDesign?.backCanvasJson || null;

  const frontParsed = tryParseJson(effectiveFrontJsonStr);
  const backParsed = tryParseJson(effectiveBackJsonStr);

  // SimpleCardStudio / unified CardDesign can live directly in snapObj, inside frontCanvasJson, or inside simpleCard
  const cardDesignRoot =
    (snapObj?.front ? snapObj : null) ||
    (frontParsed?.front ? frontParsed : null) ||
    null;
  const simpleCardObj =
    (snapObj?.simpleCard && typeof snapObj.simpleCard === 'object'
      ? (snapObj.simpleCard as Record<string, unknown>)
      : null) ||
    (frontParsed?.simpleCard && typeof frontParsed.simpleCard === 'object'
      ? (frontParsed.simpleCard as Record<string, unknown>)
      : null);

  const frontObj =
    (cardDesignRoot?.front && typeof cardDesignRoot.front === 'object'
      ? (cardDesignRoot.front as Record<string, unknown>)
      : null) || simpleCardObj;

  const backObj =
    (cardDesignRoot?.back && typeof cardDesignRoot.back === 'object'
      ? (cardDesignRoot.back as Record<string, unknown>)
      : null) ||
    (backParsed?.back && typeof backParsed.back === 'object'
      ? (backParsed.back as Record<string, unknown>)
      : null);

  const frontPreview =
    sanitizeAssetUrl(orderItem.previewFrontUrl) ||
    sanitizeAssetUrl(orderItem.designPreviewUrl) ||
    sanitizeAssetUrl(snapObj?.previewFrontUrl) ||
    sanitizeAssetUrl(snapObj?.previewUrl) ||
    sanitizeAssetUrl(linkedDesign?.previewFrontUrl) ||
    sanitizeAssetUrl(linkedDesign?.previewUrl);

  const backPreview =
    sanitizeAssetUrl(orderItem.previewBackUrl) ||
    sanitizeAssetUrl(orderItem.backPreviewUrl) ||
    sanitizeAssetUrl(snapObj?.previewBackUrl) ||
    sanitizeAssetUrl(snapObj?.backPreviewUrl) ||
    sanitizeAssetUrl(linkedDesign?.previewBackUrl) ||
    sanitizeAssetUrl(linkedDesign?.backPreviewUrl);

  const hasSavedDesign = Boolean(
    snapHasReal ||
      linkedDesign ||
      frontPreview ||
      backPreview ||
      frontObj ||
      asNonEmptyString(snapObj?.cardName),
  );

  if (!hasSavedDesign) {
    return {
      hasSavedDesign: false,
      designSnapshot: null,
      enteredFields: [],
      assets: [],
    };
  }

  const enteredFields: EnteredFieldItem[] = [];
  const seenFields = new Set<string>();

  if (frontObj) {
    pushField(enteredFields, seenFields, 'name', 'Name on Card', frontObj.name);
    pushField(enteredFields, seenFields, 'title', 'Designation / Role', frontObj.title);
    pushField(enteredFields, seenFields, 'extra', 'Contact / Extra Line', frontObj.extra);
    pushField(enteredFields, seenFields, 'company', 'Company', frontObj.company);
    pushField(enteredFields, seenFields, 'phone', 'Phone', frontObj.phone);
    pushField(enteredFields, seenFields, 'email', 'Email', frontObj.email);
    pushField(enteredFields, seenFields, 'website', 'Website', frontObj.website);
    pushField(enteredFields, seenFields, 'template', 'Layout / Template', frontObj.template || frontObj.style);
    pushField(enteredFields, seenFields, 'fontFamily', 'Typography', frontObj.fontFamily);
    pushField(enteredFields, seenFields, 'foil', 'Foil / Print Finish', frontObj.foil || frontObj.finish);
    pushField(enteredFields, seenFields, 'textColor', 'Text Colour', frontObj.textColor);
    pushField(enteredFields, seenFields, 'casing', 'Letter Casing', frontObj.casing);
    pushField(enteredFields, seenFields, 'spacing', 'Letter Spacing', frontObj.spacing);
  }

  // Legacy top-level snapshot fields
  if (snapObj) {
    pushField(enteredFields, seenFields, 'cardName', 'Card Name', snapObj.cardName);
    pushField(enteredFields, seenFields, 'cardTitle', 'Card Title', snapObj.cardTitle);
    pushField(enteredFields, seenFields, 'customText', 'Custom Text', snapObj.customText);
  }

  // Back QR data
  const qrObj =
    backObj?.qr && typeof backObj.qr === 'object' ? (backObj.qr as Record<string, unknown>) : null;
  if (qrObj && qrObj.enabled !== false) {
    pushField(enteredFields, seenFields, 'qrUrl', 'QR / Profile URL', qrObj.data);
  }

  // Fabric.js objects fallback (extracts text layers from frontCanvasJson / backCanvasJson)
  for (const [sideLabel, parsedSide] of [
    ['Front', frontParsed],
    ['Back', backParsed],
  ] as const) {
    const objects = Array.isArray(parsedSide?.objects) ? parsedSide.objects : [];
    let textIdx = 0;
    for (const rawObj of objects) {
      if (!rawObj || typeof rawObj !== 'object') continue;
      const obj = rawObj as Record<string, unknown>;
      const type = String(obj.type || '').toLowerCase();
      if (type === 'i-text' || type === 'textbox' || type === 'text') {
        textIdx += 1;
        pushField(
          enteredFields,
          seenFields,
          `fabric_${sideLabel.toLowerCase()}_${textIdx}`,
          `${sideLabel} Text #${textIdx}`,
          obj.text,
        );
      }
    }
  }

  // Assets extraction
  const assets: DesignAssetItem[] = [];
  const seenUrls = new Set<string>();

  const logoObj =
    backObj?.logo && typeof backObj.logo === 'object'
      ? (backObj.logo as Record<string, unknown>)
      : null;
  if (logoObj?.url) {
    pushAsset(
      assets,
      seenUrls,
      'logo',
      'Uploaded Logo',
      logoObj.url,
      asNonEmptyString(logoObj.publicId),
    );
  }

  for (const [sideLabel, parsedSide] of [
    ['Front', frontParsed],
    ['Back', backParsed],
  ] as const) {
    const objects = Array.isArray(parsedSide?.objects) ? parsedSide.objects : [];
    let imgIdx = 0;
    for (const rawObj of objects) {
      if (!rawObj || typeof rawObj !== 'object') continue;
      const obj = rawObj as Record<string, unknown>;
      if (String(obj.type || '').toLowerCase() === 'image' && obj.src) {
        imgIdx += 1;
        pushAsset(assets, seenUrls, 'image', `${sideLabel} Image #${imgIdx}`, obj.src);
      }
    }
  }

  if (frontPreview) {
    pushAsset(assets, seenUrls, 'front_preview', 'Front Preview Image', frontPreview);
  }
  if (backPreview) {
    pushAsset(assets, seenUrls, 'back_preview', 'Back Preview Image', backPreview);
  }

  const hasBackSide = Boolean(
    effectiveBackJsonStr ||
      backPreview ||
      (qrObj && qrObj.enabled !== false) ||
      (logoObj && sanitizeAssetUrl(logoObj.url)),
  );

  const designSnapshot: OrderItemDesignSnapshotDto = {
    designId:
      asNonEmptyString(snapObj?.designId) ||
      asNonEmptyString(orderItem.designId) ||
      linkedDesign?.id ||
      null,
    name: asNonEmptyString(snapObj?.name) || linkedDesign?.name || null,
    material:
      asNonEmptyString(cardDesignRoot?.material) ||
      asNonEmptyString(snapObj?.cardType) ||
      product?.material ||
      orderMaterial ||
      null,
    surface:
      asNonEmptyString(cardDesignRoot?.surface) ||
      asNonEmptyString(snapObj?.surface) ||
      null,
    finish:
      asNonEmptyString(frontObj?.foil) ||
      asNonEmptyString(snapObj?.finish) ||
      product?.finish ||
      null,
    color:
      asNonEmptyString(frontObj?.textColor) ||
      asNonEmptyString(snapObj?.color) ||
      product?.color ||
      null,
    colorName: product?.colorName || asNonEmptyString(orderItem.variantName) || null,
    template:
      asNonEmptyString(frontObj?.template) ||
      asNonEmptyString(snapObj?.templateId) ||
      linkedDesign?.templateId ||
      null,
    fontFamily: asNonEmptyString(frontObj?.fontFamily),
    casing: asNonEmptyString(frontObj?.casing),
    spacing: asNonEmptyString(frontObj?.spacing),
    hasBackSide,
    frontCanvasJson: effectiveFrontJsonStr,
    backCanvasJson: effectiveBackJsonStr,
    capturedAt: asNonEmptyString(snapObj?.capturedAt) || asNonEmptyString(snapObj?.backfilledAt),
    updatedAt:
      asNonEmptyString(cardDesignRoot?.updatedAt) ||
      (linkedDesign?.updatedAt ? linkedDesign.updatedAt.toISOString() : null),
  };

  return {
    hasSavedDesign: true,
    designSnapshot,
    enteredFields,
    assets,
  };
}
