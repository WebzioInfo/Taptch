import QRCode from 'qrcode';
import {
  type CardDesign,
  FOIL_ACCENT_HEX,
  buildCardQrUrl,
  resolveVariantTheme,
} from '../types/cardDesign';

/**
 * Physical ISO/IEC 7810 ID-1 NFC Card size: 85.6 mm x 54.0 mm at 300 DPI.
 * 85.6 / 25.4 * 300 = 1011.02 -> 1011 px
 * 54.0 / 25.4 * 300 = 637.79 -> 638 px
 */
export const PRINT_CARD_WIDTH_PX = 1011;
export const PRINT_CARD_HEIGHT_PX = 638;

const LOGICAL_WIDTH = 1050;
const LOGICAL_HEIGHT = 600;

function loadImageWithCors(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getLetterSpacingPx(spacing: CardDesign['front']['spacing']): number {
  if (spacing === 'ultra') return 4.5;
  if (spacing === 'normal') return 0.5;
  return 2.2;
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: 'left' | 'center' = 'left',
) {
  if (!text) return;
  if (letterSpacing <= 0.1) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }

  const chars = Array.from(text);
  const widths = chars.map((c) => ctx.measureText(c).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + letterSpacing * Math.max(0, chars.length - 1);

  let cursorX = align === 'center' ? x - totalWidth / 2 : x;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + letterSpacing;
  }
}

export async function renderCardDesignToPrintPngDataUrl(
  design: CardDesign,
  side: 'front' | 'back',
): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await (document as unknown as { fonts: { ready: Promise<unknown> } }).fonts.ready;
    } catch {
      // Proceed if font readiness API throws
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = PRINT_CARD_WIDTH_PX;
  canvas.height = PRINT_CARD_HEIGHT_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize 2D canvas context for print export.');
  }

  const theme =
    resolveVariantTheme({
      productId: design.productId,
      variantId: design.variantId,
      material: design.material,
      surface: design.surface,
    }) || resolveVariantTheme({ productId: 'prod_pvc_black' })!;

  const scaleX = PRINT_CARD_WIDTH_PX / LOGICAL_WIDTH;
  const scaleY = PRINT_CARD_HEIGHT_PX / LOGICAL_HEIGHT;
  ctx.save();
  ctx.scale(scaleX, scaleY);

  // Background fill (full-bleed flat print surface)
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const foilColor =
    design.front.textColor ||
    FOIL_ACCENT_HEX[design.front.foil] ||
    theme.primaryText;

  if (side === 'front') {
    const rawName = design.front.name || '';
    const displayName =
      design.front.casing === 'uppercase' ? rawName.toUpperCase() : rawName;
    const rawTitle = design.front.title || '';
    const displayTitle =
      design.front.casing === 'uppercase' ? rawTitle.toUpperCase() : rawTitle;
    const displayExtra = design.front.extra || '';
    const letterSpacing = getLetterSpacingPx(design.front.spacing);
    const fontFamily = design.front.fontFamily || "'Inter', sans-serif";

    // Subtle contactless waves in top-right corner matching NfcCardArtwork
    ctx.save();
    ctx.strokeStyle = foilColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    const cx = LOGICAL_WIDTH - 78;
    const cy = 78;
    for (const r of [11, 19, 27]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
    }
    ctx.restore();

    if (design.front.template === 'signature-identity') {
      ctx.fillStyle = foilColor;
      ctx.font = `600 44px ${fontFamily}`;
      drawSpacedText(ctx, displayName, LOGICAL_WIDTH / 2, 278, letterSpacing, 'center');

      if (displayTitle) {
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.font = `500 20px ${fontFamily}`;
        drawSpacedText(ctx, displayTitle, LOGICAL_WIDTH / 2, 326, letterSpacing * 0.85, 'center');
        ctx.restore();
      }

      if (displayExtra) {
        ctx.save();
        ctx.globalAlpha = 0.66;
        ctx.font = `400 18px ${fontFamily}`;
        drawSpacedText(ctx, displayExtra, LOGICAL_WIDTH / 2, 368, 0.6, 'center');
        ctx.restore();
      }
    } else {
      // executive-minimal
      ctx.fillStyle = foilColor;
      ctx.font = `600 42px ${fontFamily}`;
      drawSpacedText(ctx, displayName, 76, 444, letterSpacing, 'left');

      if (displayTitle) {
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.font = `500 19px ${fontFamily}`;
        drawSpacedText(ctx, displayTitle, 76, 488, letterSpacing * 0.8, 'left');
        ctx.restore();
      }

      if (displayExtra) {
        ctx.save();
        ctx.globalAlpha = 0.66;
        ctx.font = `400 17px ${fontFamily}`;
        drawSpacedText(ctx, displayExtra, 76, 524, 0.5, 'left');
        ctx.restore();
      }
    }
  } else {
    // Back side: QR code + optional uploaded logo + Taptch mark
    if (design.back.qr.enabled !== false) {
      const qrData = design.back.qr.data || buildCardQrUrl(design.front.name || 'taptch');
      const qrUrl = await QRCode.toDataURL(qrData, {
        width: 480,
        margin: 1,
        color: {
          dark: theme.qrColor || foilColor,
          light: '#00000000',
        },
      });
      const qrImg = await loadImageWithCors(qrUrl);
      if (qrImg) {
        const qrSize = Math.min(240, Math.max(120, design.back.qr.size || 168));
        ctx.drawImage(
          qrImg,
          (LOGICAL_WIDTH - qrSize) / 2,
          (LOGICAL_HEIGHT - qrSize) / 2 - 12,
          qrSize,
          qrSize,
        );
      }
    }

    if (design.back.logo.url && design.back.logo.position !== 'none') {
      const logoImg = await loadImageWithCors(design.back.logo.url);
      if (logoImg) {
        const maxLogoH = 72 * (design.back.logo.scale || 1);
        const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
        const drawH = maxLogoH;
        const drawW = drawH * ratio;
        if (design.back.logo.position === 'top-left') {
          ctx.drawImage(logoImg, 64, 56, drawW, drawH);
        } else {
          ctx.drawImage(logoImg, (LOGICAL_WIDTH - drawW) / 2, LOGICAL_HEIGHT - drawH - 52, drawW, drawH);
        }
      }
    }

    ctx.save();
    ctx.fillStyle = foilColor;
    ctx.globalAlpha = 0.55;
    ctx.font = `600 16px 'Inter', sans-serif`;
    drawSpacedText(ctx, 'TAPTCH', LOGICAL_WIDTH - 150, LOGICAL_HEIGHT - 44, 2.4, 'left');
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/png', 1.0);
}

export function triggerFileDownload(href: string, filename: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadAssetSafely(url: string, filename: string) {
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerFileDownload(objectUrl, filename);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  } catch {
    // Cross-origin fallback when server does not permit CORS blob fetch
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
