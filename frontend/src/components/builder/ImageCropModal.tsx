import React, { useCallback, useEffect, useState } from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import { Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Modal } from '../ui/modal';
import { renderCroppedImageFile } from './cropImage';

export interface ImageCropModalProps {
  open: boolean;
  imageSrc: string | null;
  fileName: string;
  mimeType: string;
  aspectRatio: number;
  aspectLabel?: string;
  maxDimension?: number;
  onCancel: () => void;
  onApply: (croppedFile: File) => Promise<void> | void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.15;

export function ImageCropModal({
  open,
  imageSrc,
  fileName,
  mimeType,
  aspectRatio,
  aspectLabel = '1:1 Square',
  maxDimension = 1024,
  onCancel,
  onApply,
}: ImageCropModalProps) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [croppedAreaPct, setCroppedAreaPct] = useState<Area | null>(null);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
      setCroppedAreaPct(null);
      setApplying(false);
      setError(null);
    }
  }, [open, imageSrc, aspectRatio]);

  const handleCropComplete = useCallback((croppedArea: Area, pixelArea: Area) => {
    setCroppedAreaPct(croppedArea);
    setCroppedAreaPixels(pixelArea);
  }, []);

  const handleReset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setError(null);
  };

  const handleApplyClick = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setApplying(true);
    setError(null);
    try {
      const croppedFile = await renderCroppedImageFile({
        imageSrc,
        pixelCrop: croppedAreaPixels,
        originalFileName: fileName,
        originalMimeType: mimeType,
        maxDimension,
      });
      await onApply(croppedFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to crop image. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      open={open && Boolean(imageSrc)}
      onClose={applying ? () => undefined : onCancel}
      title="Crop Profile Photo"
      subtitle={`Drag to reposition and zoom to fit (${aspectLabel})`}
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-3 w-full">
          <button
            type="button"
            onClick={handleReset}
            disabled={applying}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white px-4 min-h-[40px] text-xs font-medium text-[#3B475B] hover:bg-[#F3F4F6] hover:text-[#202C3F] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={applying}
              className="inline-flex items-center justify-center rounded-full border border-[#DCE2EA] bg-white px-5 min-h-[40px] text-xs font-medium text-[#3B475B] hover:bg-[#F3F4F6] hover:text-[#202C3F] disabled:opacity-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyClick}
              disabled={applying || !croppedAreaPixels}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white px-6 min-h-[40px] text-xs font-medium hover:bg-[#151E2C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {applying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{applying ? 'Applying...' : 'Apply Crop'}</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_140px] gap-4 items-start">
          {/* Interactive Crop Viewport */}
          <div className="relative w-full h-[320px] sm:h-[380px] rounded-2xl overflow-hidden bg-[#0F172A] touch-none select-none">
            {imageSrc && (
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={aspectRatio}
                cropShape="rect"
                showGrid
                restrictPosition
                minZoom={MIN_ZOOM}
                maxZoom={MAX_ZOOM}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
              />
            )}
          </div>

          {/* Real-time Result Preview */}
          <div className="flex md:flex-col items-center md:items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#5F6178]">
              Live Preview
            </span>
            <div
              className="relative w-20 sm:w-24 md:w-full overflow-hidden rounded-2xl border border-[#DCE2EA] bg-[#E2E8F0] shrink-0"
              style={{ aspectRatio: String(aspectRatio) }}
            >
              {imageSrc && croppedAreaPct ? (
                <img
                  src={imageSrc}
                  alt="Cropped preview"
                  className="absolute max-w-none pointer-events-none select-none"
                  style={{
                    width: `${(100 / Math.max(croppedAreaPct.width, 0.01)) * 100}%`,
                    height: `${(100 / Math.max(croppedAreaPct.height, 0.01)) * 100}%`,
                    left: `${(-croppedAreaPct.x / Math.max(croppedAreaPct.width, 0.01)) * 100}%`,
                    top: `${(-croppedAreaPct.y / Math.max(croppedAreaPct.height, 0.01)) * 100}%`,
                    objectFit: 'cover',
                  }}
                />
              ) : imageSrc ? (
                <img
                  src={imageSrc}
                  alt="Initial preview"
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>
            <p className="text-[11px] text-[#64748B] leading-snug">
              Matches your active template&apos;s photo container ({aspectLabel}).
            </p>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
            disabled={applying || zoom <= MIN_ZOOM}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#3B475B] hover:bg-white hover:text-[#202C3F] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <input
            type="range"
            aria-label="Zoom"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            disabled={applying}
            className="flex-1 accent-[#202C3F] cursor-pointer"
          />

          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
            disabled={applying || zoom >= MAX_ZOOM}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#3B475B] hover:bg-white hover:text-[#202C3F] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <span className="w-11 text-right text-xs font-mono text-[#475569] tabular-nums">
            {zoom.toFixed(1)}x
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2 text-xs text-[#991b1b]"
          >
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
