import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  GripVertical,
  ImagePlus,
  Loader2,
  RotateCcw,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { env } from '../../../config/env';
import {
  PRODUCT_IMAGE_ALLOWED_TYPES,
  PRODUCT_IMAGE_MAX_BYTES,
  PRODUCT_IMAGE_MAX_COUNT,
} from './productValidation';
import type { ProductImageItem } from './types';

export interface UploadTileState {
  localId: string;
  id?: string;
  url: string;
  storageKey?: string | null;
  previewUrl: string;
  fileName: string;
  fileSize: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
  file?: File;
  isNewUpload: boolean;
}

interface ProductImagesUploaderProps {
  productName: string;
  tiles: UploadTileState[];
  onTilesChange: React.Dispatch<React.SetStateAction<UploadTileState[]>>;
  disabled?: boolean;
  isLoadingExisting?: boolean;
}

const MAX_CONCURRENT_UPLOADS = 3;

export function createInitialTilesFromProduct(images: ProductImageItem[]): UploadTileState[] {
  return images.map((img, idx) => ({
    localId: img.id || `existing-${idx}-${img.url}`,
    id: img.id,
    url: img.url,
    storageKey: img.storageKey ?? null,
    previewUrl: img.url,
    fileName: img.url.split('/').pop() || `image-${idx + 1}`,
    fileSize: 0,
    status: 'done',
    progress: 100,
    isNewUpload: false,
  }));
}

export async function cleanupUnsavedProductUploads(tiles: UploadTileState[]) {
  const newKeys = tiles.filter(
    (t) => t.isNewUpload && t.status === 'done' && t.storageKey,
  );
  await Promise.allSettled(
    newKeys.map((t) =>
      ApiClient.post('/api/v1/uploads/cleanup', {
        url: t.url,
        publicId: t.storageKey,
      }),
    ),
  );
}

export function ProductImagesUploader({
  productName,
  tiles,
  onTilesChange,
  disabled = false,
  isLoadingExisting = false,
}: ProductImagesUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeXhrsRef = useRef<Map<string, XMLHttpRequest>>(new Map());
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [rejectedErrors, setRejectedErrors] = useState<string[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Abort in-flight XHRs on unmount
  useEffect(() => {
    const xhrs = activeXhrsRef.current;
    return () => {
      xhrs.forEach((xhr) => xhr.abort());
      xhrs.clear();
    };
  }, []);

  const uploadSingleTile = useCallback(
    (tile: UploadTileState) => {
      if (!tile.file) return;
      const formData = new FormData();
      formData.append('file', tile.file);
      formData.append('category', 'product');
      formData.append('assetType', 'product');

      const base = (env.apiUrl || '').replace(/\/+$/, '');
      const uploadUrl = base
        ? base.endsWith('/api')
          ? `${base.slice(0, -4)}/api/v1/uploads`
          : `${base}/api/v1/uploads`
        : '/api/v1/uploads';

      const xhr = new XMLHttpRequest();
      activeXhrsRef.current.set(tile.localId, xhr);
      xhr.open('POST', uploadUrl);
      xhr.withCredentials = true;
      const localToken =
        typeof window !== 'undefined' ? localStorage.getItem('taptch_session_token') : null;
      if (localToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${localToken}`);
      }

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onTilesChange((prev) =>
          prev.map((item) =>
            item.localId === tile.localId ? { ...item, progress: pct } : item,
          ),
        );
      };

      xhr.onload = () => {
        activeXhrsRef.current.delete(tile.localId);
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const parsed = JSON.parse(xhr.responseText);
            const data = parsed?.data ?? parsed;
            const uploadedUrl = data?.url;
            const storageKey = data?.storageKey || data?.publicId || null;
            if (!uploadedUrl) {
              throw new Error('Upload succeeded without an image URL.');
            }
            onTilesChange((prev) =>
              prev.map((item) =>
                item.localId === tile.localId
                  ? {
                      ...item,
                      status: 'done',
                      progress: 100,
                      url: uploadedUrl,
                      storageKey,
                      error: undefined,
                    }
                  : item,
              ),
            );
          } catch (err) {
            onTilesChange((prev) =>
              prev.map((item) =>
                item.localId === tile.localId
                  ? {
                      ...item,
                      status: 'error',
                      error: err instanceof Error ? err.message : 'Invalid upload response.',
                    }
                  : item,
              ),
            );
          }
        } else {
          let errMsg = `Upload failed (HTTP ${xhr.status}).`;
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (parsed?.message) errMsg = String(parsed.message);
          } catch {
            // Keep default message
          }
          onTilesChange((prev) =>
            prev.map((item) =>
              item.localId === tile.localId
                ? { ...item, status: 'error', error: errMsg }
                : item,
            ),
          );
        }
      };

      xhr.onerror = () => {
        activeXhrsRef.current.delete(tile.localId);
        onTilesChange((prev) =>
          prev.map((item) =>
            item.localId === tile.localId
              ? { ...item, status: 'error', error: 'Network error during upload.' }
              : item,
          ),
        );
      };

      xhr.send(formData);
    },
    [onTilesChange],
  );

  // Concurrency queue dispatcher (max 3 concurrent uploads)
  useEffect(() => {
    const uploadingCount = tiles.filter((t) => t.status === 'uploading').length;
    const availableSlots = MAX_CONCURRENT_UPLOADS - uploadingCount;
    if (availableSlots <= 0) return;

    const queued = tiles.filter((t) => t.status === 'queued').slice(0, availableSlots);
    if (queued.length === 0) return;

    const queuedIds = new Set(queued.map((q) => q.localId));
    onTilesChange((prev) =>
      prev.map((item) =>
        queuedIds.has(item.localId)
          ? { ...item, status: 'uploading', progress: 5, error: undefined }
          : item,
      ),
    );

    queued.forEach((tile) => {
      uploadSingleTile(tile);
    });
  }, [tiles, onTilesChange, uploadSingleTile]);

  const handleFilesSelected = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0 || disabled) return;

      const incoming = Array.from(fileList);
      const errors: string[] = [];
      const existingSignatures = new Set(
        tiles.map((t) => `${t.fileName.toLowerCase()}::${t.fileSize}`),
      );
      let remainingSlots = Math.max(0, PRODUCT_IMAGE_MAX_COUNT - tiles.length);

      const newTiles: UploadTileState[] = [];

      for (const file of incoming) {
        if (!PRODUCT_IMAGE_ALLOWED_TYPES.has(file.type.toLowerCase())) {
          errors.push(`${file.name}: Unsupported type. Only JPG, PNG, and WebP are allowed.`);
          continue;
        }
        if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
          errors.push(`${file.name}: Exceeds 5 MB limit.`);
          continue;
        }
        const sig = `${file.name.toLowerCase()}::${file.size}`;
        if (existingSignatures.has(sig)) {
          errors.push(`${file.name}: Duplicate file skipped.`);
          continue;
        }
        if (remainingSlots <= 0) {
          errors.push(`${file.name}: Max ${PRODUCT_IMAGE_MAX_COUNT} images per product reached.`);
          continue;
        }

        existingSignatures.add(sig);
        remainingSlots -= 1;

        const previewUrl = URL.createObjectURL(file);
        newTiles.push({
          localId: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          url: '',
          previewUrl,
          fileName: file.name,
          fileSize: file.size,
          status: 'queued',
          progress: 0,
          file,
          isNewUpload: true,
        });
      }

      setRejectedErrors(errors);
      if (newTiles.length > 0) {
        onTilesChange((prev) => [...prev, ...newTiles]);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [disabled, onTilesChange, tiles],
  );

  const handleRemoveTile = (localId: string) => {
    const xhr = activeXhrsRef.current.get(localId);
    if (xhr) {
      xhr.abort();
      activeXhrsRef.current.delete(localId);
    }

    const target = tiles.find((t) => t.localId === localId);
    if (target?.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl);
    }
    if (target?.isNewUpload && target.status === 'done' && target.storageKey) {
      void ApiClient.post('/api/v1/uploads/cleanup', {
        url: target.url,
        publicId: target.storageKey,
      }).catch(() => undefined);
    }

    onTilesChange((prev) => prev.filter((t) => t.localId !== localId));
  };

  const handleRetryTile = (localId: string) => {
    onTilesChange((prev) =>
      prev.map((t) =>
        t.localId === localId ? { ...t, status: 'queued', progress: 0, error: undefined } : t,
      ),
    );
  };

  const handleSetPrimary = (index: number) => {
    if (index <= 0 || index >= tiles.length) return;
    onTilesChange((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });
  };

  const handleDropReorder = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }
    onTilesChange((prev) => {
      const next = [...prev];
      const [moved] = next.splice(draggedIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDraggedIndex(null);
  };

  const uploadingCount = tiles.filter(
    (t) => t.status === 'uploading' || t.status === 'queued',
  ).length;

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-[#111111]">
          Product images
        </label>
        <span className="text-[11px] text-[#64748B]">
          {tiles.length} / {PRODUCT_IMAGE_MAX_COUNT} · JPG, PNG, WebP (max 5 MB each)
        </span>
      </div>

      {/* Dropzone */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Upload product images. Press Enter or Space to choose files, or drag and drop images here."
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          if (!disabled) handleFilesSelected(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] ${
          isDraggingOver
            ? 'border-[#111111] bg-[#f3f4f6]'
            : 'border-[#d4d6dc] bg-[#f7f7f5] hover:border-[#9ca3af]'
        } ${disabled ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}
        onClick={() => {
          if (!disabled) fileInputRef.current?.click();
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="hidden"
        />
        <Upload className="h-5 w-5 text-[#3B475B]" aria-hidden="true" />
        <p className="mt-2 text-xs font-medium text-[#111111]">
          Drag and drop product images here
        </p>
        <p className="mt-0.5 text-[11px] text-[#64748B]">
          Upload multiple files at once · Drag thumbnails below to reorder
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
          className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d4d6dc] bg-white px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#f3f4f6]"
        >
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Choose files</span>
        </button>
      </div>

      {/* Live Upload Progress Status */}
      <div aria-live="polite" className="sr-only">
        {uploadingCount > 0 ? `Uploading ${uploadingCount} product image(s)...` : ''}
      </div>

      {/* Inline Rejected File Errors */}
      {rejectedErrors.length > 0 && (
        <div
          role="alert"
          aria-live="polite"
          className="space-y-1 rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]"
        >
          <div className="flex items-center justify-between font-medium">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Some files were not added
            </span>
            <button
              type="button"
              onClick={() => setRejectedErrors([])}
              className="text-[11px] underline"
            >
              Dismiss
            </button>
          </div>
          <ul className="list-disc pl-5 text-[11px]">
            {rejectedErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Loading skeleton when fetching existing images */}
      {isLoadingExisting && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-[#ececef]" />
          ))}
        </div>
      )}

      {/* Thumbnail Grid */}
      {!isLoadingExisting && tiles.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {tiles.map((tile, idx) => {
            const isPrimary = idx === 0;
            const altBase = productName.trim() || 'Product';
            return (
              <div
                key={tile.localId}
                draggable={!disabled && tile.status === 'done'}
                onDragStart={() => setDraggedIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropReorder(idx)}
                className={`group relative overflow-hidden rounded-xl border bg-white ${
                  isPrimary ? 'border-[#111111]' : 'border-[#e2e4e8]'
                }`}
              >
                <div className="relative aspect-[4/3] w-full bg-[#f7f7f5]">
                  <img
                    src={tile.previewUrl || tile.url}
                    alt={`${altBase} image ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />

                  {/* Uploading overlay */}
                  {(tile.status === 'uploading' || tile.status === 'queued') && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111111]/65 px-2 text-white">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="mt-1 font-mono text-[10px]">{tile.progress}%</span>
                    </div>
                  )}

                  {/* Error overlay */}
                  {tile.status === 'error' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#991b1b]/85 px-2 text-center text-white">
                      <span className="line-clamp-2 text-[10px] font-medium">
                        {tile.error || 'Upload failed'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRetryTile(tile.localId)}
                        className="mt-1.5 inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-[#111111]"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        Retry
                      </button>
                    </div>
                  )}

                  {/* Top-left Primary badge / Drag handle */}
                  <div className="absolute left-1.5 top-1.5 flex items-center gap-1">
                    {isPrimary ? (
                      <span className="rounded bg-[#111111] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Primary
                      </span>
                    ) : (
                      <span
                        title="Drag to reorder"
                        className="inline-flex h-5 w-5 cursor-grab items-center justify-center rounded bg-black/55 text-white opacity-80"
                      >
                        <GripVertical className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  {/* Top-right Remove (x) button */}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveTile(tile.localId)}
                    aria-label={`Remove ${tile.fileName}`}
                    className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-[#991b1b]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>

                {/* Footer bar: Set as primary */}
                {!isPrimary && tile.status === 'done' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSetPrimary(idx)}
                    className="flex w-full items-center justify-center gap-1 border-t border-[#ececef] py-1 text-[10px] font-medium text-[#3B475B] transition-colors hover:bg-[#f7f7f5] hover:text-[#111111]"
                  >
                    <Star className="h-2.5 w-2.5" />
                    <span>Set as primary</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
