import * as React from 'react';
import {
  Upload,
  Link as LinkIcon,
  Trash2,
  Loader2,
  AlertCircle,
  Image as ImageIcon,
  Copy,
  Check,
} from 'lucide-react';
import { ApiClient } from '@/services/api';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ImageCropModal } from './ImageCropModal';

export interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  category?: 'avatar' | 'logo' | 'cover' | 'product';
  placeholder?: string;
  compact?: boolean;
  enableCrop?: boolean;
  cropAspectRatio?: number;
  cropAspectLabel?: string;
  cropMaxDimension?: number;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export function isValidImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('blob:') || /^(javascript|vbscript):/i.test(trimmed)) return false;
  if (trimmed.startsWith('/api/v1/uploads/file/') || trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) return;
  }

  throw new Error('Clipboard access is unavailable in this browser.');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  category = 'avatar',
  placeholder = 'https://images.unsplash.com/photo-...',
  compact = false,
  enableCrop,
  cropAspectRatio = 1,
  cropAspectLabel = '1:1 Square',
  cropMaxDimension = 1024,
}: ImageUploadFieldProps) {
  const imageTypes = category === 'product' ? [...ALLOWED_TYPES, 'image/gif', 'image/avif'] : ALLOWED_TYPES;
  const formatsLabel = category === 'product' ? 'JPG, PNG, WebP, GIF, or AVIF' : 'JPG, PNG, or WebP';
  const shouldCrop = enableCrop ?? category === 'avatar';
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const objectUrlRef = React.useRef<string | null>(null);
  const cropUrlRef = React.useRef<string | null>(null);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<number>(0);
  const [previewSrc, setPreviewSrc] = React.useState<string>(value);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [copyError, setCopyError] = React.useState<string | null>(null);
  const [pendingCrop, setPendingCrop] = React.useState<{
    src: string;
    fileName: string;
    mimeType: string;
  } | null>(null);

  // Sync external value changes when not actively showing a temporary local preview
  React.useEffect(() => {
    if (!isUploading) {
      setPreviewSrc(value);
      setLoadError(null);
      setUrlError(value && !isValidImageUrl(value) ? 'Enter a valid http(s) image URL.' : null);
    }
  }, [value, isUploading]);

  // Revoke temporary object URL & clear timers on unmount
  React.useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (cropUrlRef.current) {
        URL.revokeObjectURL(cropUrlRef.current);
        cropUrlRef.current = null;
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const revokeTempUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const revokeCropUrl = () => {
    if (cropUrlRef.current) {
      URL.revokeObjectURL(cropUrlRef.current);
      cropUrlRef.current = null;
    }
  };

  const uploadImageFile = async (file: File) => {
    revokeTempUrl();
    const tempObjectUrl = URL.createObjectURL(file);
    objectUrlRef.current = tempObjectUrl;
    setPreviewSrc(tempObjectUrl);
    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(25);

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setUploadProgress(60);

      const response = await ApiClient.post<{ url: string }>('/api/v1/uploads/image', {
        dataUrl,
        filename: file.name,
        category,
      });

      setUploadProgress(100);
      const persistedUrl = response?.url;
      if (!persistedUrl) {
        throw new Error('Upload succeeded without returning an image URL.');
      }

      revokeTempUrl();
      const previousUrl = value;
      setPreviewSrc(persistedUrl);
      onChange(persistedUrl);

      if (previousUrl && previousUrl !== persistedUrl && previousUrl.includes('cloudinary.com')) {
        ApiClient.post('/api/v1/uploads/cleanup', { url: previousUrl }).catch(() => { });
      }
    } catch (err) {
      revokeTempUrl();
      setPreviewSrc(value);
      setUploadError((err as { statusCode?: number })?.statusCode === 503
        ? 'Image storage is unavailable. Paste a public HTTPS image link below or try again later.'
        : err instanceof Error ? err.message : 'Image upload failed. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUrlError(null);
    setLoadError(null);
    setCopyError(null);

    if (!imageTypes.includes(file.type)) {
      setUrlError(`Choose a ${formatsLabel} image.`);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setUrlError('Image exceeds the 5 MB size limit.');
      return;
    }

    if (shouldCrop) {
      revokeCropUrl();
      const cropSrc = URL.createObjectURL(file);
      cropUrlRef.current = cropSrc;
      setPendingCrop({
        src: cropSrc,
        fileName: file.name,
        mimeType: file.type,
      });
      return;
    }

    await uploadImageFile(file);
  };

  const handleCancelCrop = () => {
    revokeCropUrl();
    setPendingCrop(null);
  };

  const handleApplyCrop = async (croppedFile: File) => {
    revokeCropUrl();
    setPendingCrop(null);
    await uploadImageFile(croppedFile);
  };

  const handleUrlInputChange = (nextRaw: string) => {
    revokeTempUrl();
    setLoadError(null);
    setCopyError(null);
    setCopied(false);
    onChange(nextRaw);
    setPreviewSrc(nextRaw);

    if (nextRaw.trim() && !isValidImageUrl(nextRaw)) {
      setUrlError('Enter a valid http:// or https:// image URL.');
    } else {
      setUploadError(null);
      setUrlError(null);
    }
  };

  const handleCopyUrl = async () => {
    const cleanUrl = value.trim();
    setCopyError(null);
    if (!cleanUrl || cleanUrl.startsWith('blob:')) {
      setCopied(false);
      setCopyError('No accessible image URL to copy yet.');
      return;
    }
    if (!isValidImageUrl(cleanUrl)) {
      setCopied(false);
      setCopyError('Cannot copy an invalid image URL.');
      return;
    }

    try {
      await copyTextToClipboard(cleanUrl);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setCopied(false);
      setCopyError(err instanceof Error ? err.message : 'Failed to copy image URL.');
    }
  };

  const handleRemove = () => {
    const previousUrl = value;
    revokeTempUrl();
    setUploadError(null);
    setUrlError(null);
    setLoadError(null);
    setCopyError(null);
    setCopied(false);
    setPreviewSrc('');
    onChange('');
    if (previousUrl && previousUrl.includes('cloudinary.com')) {
      ApiClient.post('/api/v1/uploads/cleanup', { url: previousUrl }).catch(() => { });
    }
  };

  const activeError = uploadError || urlError || loadError || copyError;

  return (
    <div className={`@container min-w-0 ${compact ? 'space-y-2.5' : 'rounded-2xl bg-[#F3F4F6] p-5 sm:p-6 space-y-4'}`}>
      <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
            {label}
          </Label>
          {previewSrc && !isUploading && (
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffffff] text-xs font-medium text-[#4B4B4B] hover:bg-[#ffdad6] hover:text-[#93000a] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          )}
      </div>

      <div className={`flex flex-col items-start gap-4 min-w-0 ${!compact && (category === 'logo' || category === 'cover') ? 'items-center' : '@sm:flex-row @sm:items-center'}`}>
        {/* Live Thumbnail Preview */}
        <div
          className={`${compact
              ? 'w-12 h-12 rounded-xl'
              : category === 'cover' ? 'w-full h-24 rounded-xl'
              : category === 'logo' ? 'w-24 h-24 rounded-xl'
              : category === 'avatar'
                ? 'w-20 h-20 rounded-full shadow-[0_12px_28px_-8px_rgba(12,12,13,0.18)]'
                : 'w-16 h-16 rounded-2xl'
            } shrink-0 bg-[#DCE2EA] overflow-hidden flex items-center justify-center relative`}
        >
          {previewSrc && !loadError ? (
            <img
              src={previewSrc}
              alt={label}
              className={category === 'logo' ? 'w-full h-full object-contain bg-white p-2' : category === 'cover' ? 'w-full h-full object-contain bg-white' : 'w-full h-full object-cover'}
              onError={() => {
                if (!isUploading) {
                  setLoadError('Unable to load image from this URL.');
                }
              }}
              onLoad={() => setLoadError(null)}
            />
          ) : (
            <ImageIcon className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} text-[#64748B]`} />
          )}

          {isUploading && (
            <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
              <Loader2 className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-white animate-spin`} />
            </div>
          )}
        </div>

        {/* Upload Button + Progress + URL Input & Copy Action */}
        {!compact && (category === 'cover' || category === 'logo') && (
          <p className="text-xs text-slate-600">{category === 'logo' ? 'A square logo works best.' : 'Use a wide banner (2.4:1). Keep text near the centre.'}</p>
        )}
        <div className="flex-1 w-full min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept={imageTypes.join(',')}
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-[#ffffff] px-4 min-h-[36px] text-xs font-medium transition-colors shrink-0 disabled:opacity-60 cursor-pointer"
              title={value ? 'Replace Image' : 'Upload Image'}
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading {uploadProgress}%</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>{value ? 'Replace Image' : 'Upload Image'}</span>
                </>
              )}
            </button>
            {!compact && (
                <span className="text-xs text-[#4B4B4B]">
                  {formatsLabel} (max 5 MB)
                </span>
              )}
              </div>

            {isUploading && (
              <div className="w-full h-1.5 rounded-full bg-[#DCE2EA] overflow-hidden">
                <div
                  className="h-full bg-[#202C3F] rounded-full transition-all duration-150"
                  style={{ width: `${Math.max(8, uploadProgress)}%` }}
                />
              </div>
            )}

            <div className="flex flex-col @lg:flex-row items-stretch @lg:items-center gap-2 min-w-0">
              <div className="relative flex-1 min-w-0">
                <LinkIcon className="w-3.5 h-3.5 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none shrink-0" />
                <Input
                  type="url"
                  value={value}
                  onChange={(e) => handleUrlInputChange(e.target.value)}
                  placeholder={placeholder}
                  aria-label={`${label} URL`}
                  className="pl-9 h-10 rounded-full bg-[#ffffff] border-[#CBD5E1] font-mono text-xs text-[#202C3F] w-full min-w-0"
                />
              </div>

              <button
                type="button"
                onClick={handleCopyUrl}
                disabled={!value.trim() || isUploading}
                aria-label={`Copy ${label} URL`}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full bg-[#ffffff] border border-[#CBD5E1] hover:bg-[#e7e8e9] text-xs font-medium text-[#202C3F] transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#166534] shrink-0" />
                    <span className="text-[#166534]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#3B475B] shrink-0" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {activeError && (
          <div className="flex items-center gap-1.5 text-xs text-[#ba1a1a]" role="alert">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{activeError}</span>
          </div>
        )}

        {shouldCrop && (
          <ImageCropModal
            open={Boolean(pendingCrop)}
            imageSrc={pendingCrop?.src ?? null}
            fileName={pendingCrop?.fileName ?? 'avatar.jpg'}
            mimeType={pendingCrop?.mimeType ?? 'image/jpeg'}
            aspectRatio={cropAspectRatio}
            aspectLabel={cropAspectLabel}
            maxDimension={cropMaxDimension}
            onCancel={handleCancelCrop}
            onApply={handleApplyCrop}
          />
        )}
      </div>
      );
  }
