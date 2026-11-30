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

export interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  category?: 'avatar' | 'logo' | 'cover' | 'product';
  placeholder?: string;
  compact?: boolean;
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
  }: ImageUploadFieldProps) {
    const fileInputRef = React.useRef<HTMLInputElement | null>(null);
    const objectUrlRef = React.useRef<string | null>(null);
    const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    const [isUploading, setIsUploading] = React.useState(false);
    const [uploadProgress, setUploadProgress] = React.useState<number>(0);
    const [previewSrc, setPreviewSrc] = React.useState<string>(value);
    const [urlError, setUrlError] = React.useState<string | null>(null);
    const [loadError, setLoadError] = React.useState<string | null>(null);
    const [copied, setCopied] = React.useState(false);
    const [copyError, setCopyError] = React.useState<string | null>(null);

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

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setUrlError(null);
      setLoadError(null);
      setCopyError(null);

      if (!ALLOWED_TYPES.includes(file.type)) {
        setUrlError('Unsupported file type. Please choose a JPG, JPEG, PNG, or WebP image.');
        return;
      }

      if (file.size > MAX_FILE_BYTES) {
        setUrlError('Image exceeds the 5 MB size limit.');
        return;
      }

      revokeTempUrl();
      const tempObjectUrl = URL.createObjectURL(file);
      objectUrlRef.current = tempObjectUrl;
      setPreviewSrc(tempObjectUrl);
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
        setUrlError(err instanceof Error ? err.message : 'Image upload failed. Please try again.');
      } finally {
        setIsUploading(false);
        setUploadProgress(0);
      }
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

    const activeError = urlError || loadError || copyError;

    return (
        <div className="space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs text-[var(--ink)] font-medium">{label}</Label>
            {previewSrc && !isUploading && (
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--danger)] transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Remove</span>
              </button>
            )}
          </div>

            <div className="flex items-start gap-3 min-w-0">
              {/* Live Thumbnail Preview */}
              <div
                className={`${compact ? 'w-11 h-11 rounded-lg' : 'w-14 h-14 rounded-xl'} shrink-0 border border-[var(--border)] bg-[var(--bg-raised)] overflow-hidden flex items-center justify-center relative`}
              >
                {previewSrc && !loadError ? (
                  <img
                    src={previewSrc}
                    alt={label}
                    className="w-full h-full object-cover"
                    onError={() => {
                      if (!isUploading) {
                        setLoadError('Unable to load image from this URL.');
                      }
                    }}
                    onLoad={() => setLoadError(null)}
                  />
                ) : (
            <ImageIcon className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-[var(--ink-muted)] opacity-50`} />
                )}

                {isUploading && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-white animate-spin`} />
                  </div>
                )}
              </div>

                  {/* Upload Button + Full-Width URL Input & Copy Action */}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--accent)] px-3 py-1.5 h-8 text-xs font-medium text-[var(--ink)] transition-colors shrink-0 disabled:opacity-60"
                        title={value ? 'Replace Image' : 'Upload Image'}
                      >
                        {isUploading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-text)]" />
                            <span>Uploading {uploadProgress}%</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                            <span>{value ? 'Replace Image' : 'Upload Image'}</span>
                          </>
                        )}
                      </button>
                      {!compact && (
                        <span className="text-[10px] text-[var(--ink-muted)]">
                          JPG, PNG, or WebP (max 5 MB)
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
                      <div className="relative flex-1 min-w-0">
                        <LinkIcon className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none shrink-0" />
                        <Input
                          type="url"
                          value={value}
                          onChange={(e) => handleUrlInputChange(e.target.value)}
                          placeholder={placeholder}
                          aria-label={`${label} URL`}
                          className="pl-8 h-8 font-mono text-[11px] w-full min-w-0"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        disabled={!value.trim() || isUploading}
                        aria-label={`Copy ${label} URL`}
                        className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink)] transition-colors shrink-0 disabled:opacity-50"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {activeError && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--danger)]" role="alert">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{activeError}</span>
                    </div>
      )}
                  </div>
                );
}
