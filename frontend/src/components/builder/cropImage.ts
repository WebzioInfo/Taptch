import type { Area } from 'react-easy-crop';

export interface TemplateAvatarCropSpec {
  aspectRatio: number;
  label: string;
  maxDimension: number;
}

/**
 * Derives the exact crop aspect ratio from the active profile template's
 * avatar/portrait container without modifying any template styles.
 */
export function getTemplateAvatarCropSpec(templateId?: string | null): TemplateAvatarCropSpec {
  const id = (templateId || '').toLowerCase().trim();
  if (id === 'terracotta-hero') {
    return { aspectRatio: 4 / 5, label: '4:5 Portrait', maxDimension: 1200 };
  }
  if (id === 'cinematic-noir') {
    return { aspectRatio: 3 / 4, label: '3:4 Portrait', maxDimension: 1200 };
  }
  return { aspectRatio: 1, label: '1:1 Square', maxDimension: 1024 };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to load selected image for cropping.'));
    img.src = src;
  });
}

export async function renderCroppedImageFile(options: {
  imageSrc: string;
  pixelCrop: Area;
  originalFileName: string;
  originalMimeType: string;
  maxDimension?: number;
}): Promise<File> {
  const {
    imageSrc,
    pixelCrop,
    originalFileName,
    originalMimeType,
    maxDimension = 1024,
  } = options;

  const image = await loadImageElement(imageSrc);

  const srcW = Math.max(1, Math.round(pixelCrop.width));
  const srcH = Math.max(1, Math.round(pixelCrop.height));
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(
    image,
    Math.max(0, Math.round(pixelCrop.x)),
    Math.max(0, Math.round(pixelCrop.y)),
    srcW,
    srcH,
    0,
    0,
    outW,
    outH,
  );

  const outputType =
    originalMimeType === 'image/png'
      ? 'image/png'
      : originalMimeType === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg';

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to export cropped image.'));
      },
      outputType,
      0.92,
    );
  });

  const baseName = originalFileName.replace(/\.[^.]+$/, '') || 'avatar';
  const ext =
    outputType === 'image/png' ? 'png' : outputType === 'image/webp' ? 'webp' : 'jpg';

  return new File([blob], `${baseName}-cropped.${ext}`, { type: outputType });
}
