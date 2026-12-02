import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/modal';
import { resolveCardPublicUrl } from '../../../lib/card-url';
import type { AdminCardRow } from './types';

interface QrPreviewModalProps {
  card: AdminCardRow | null;
  onClose: () => void;
}

export function QrPreviewModal({ card, onClose }: QrPreviewModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const publicUrl = card ? resolveCardPublicUrl(card) : '';

  useEffect(() => {
    if (!card || !publicUrl) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    setGenerating(true);
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(publicUrl, {
          width: 320,
          margin: 2,
          color: { dark: '#111111', light: '#FFFFFF' },
        }),
      )
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setGenerating(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataUrl(null);
          setGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [card, publicUrl]);

  const handleCopy = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    if (!dataUrl || !card) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${card.cardCode || card.id}-qr.png`;
    link.click();
  };

  return (
    <Modal
      open={Boolean(card)}
      onClose={onClose}
      title="QR Code Preview"
      subtitle={card?.cardCode || card?.id}
      size="sm"
    >
      {card && (
        <div className="space-y-5">
          <div className="flex flex-col items-center justify-center rounded-xl bg-[#f7f7f5] p-6">
            {generating ? (
              <div className="flex h-52 w-52 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#5f5e61]" />
              </div>
            ) : dataUrl ? (
              <img
                src={dataUrl}
                alt={`QR code for ${card.cardCode || card.id}`}
                className="h-52 w-52 rounded-lg bg-white p-2"
              />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center text-xs text-[#77777b]">
                Unable to generate QR code
              </div>
            )}
          </div>

          <div className="rounded-lg bg-[#f7f7f5] px-3.5 py-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#77777b]">
              NFC Redirect URL
            </div>
            <div className="mt-1 break-all font-mono text-xs text-[#111111]">{publicUrl}</div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#e8e8ea]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy URL'}
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#e8e8ea]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!dataUrl}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Download PNG
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
