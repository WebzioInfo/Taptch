import React, { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer, Download, X, AlertCircle, Loader2 } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { env } from '../../config/env';

interface InvoicePreviewModalProps {
  open: boolean;
  orderId: string;
  orderNumber: string;
  onClose: () => void;
}

interface OrderInvoiceResponse {
  invoice: {
    invoiceNumber: string;
    orderNumber: string;
    seller?: {
      missingConfigWarning?: string | null;
    };
  };
  html: string;
}

export function InvoicePreviewModal({
  open,
  orderId,
  orderNumber,
  onClose,
}: InvoicePreviewModalProps) {
  const printFrameRef = useRef<HTMLIFrameElement | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery<OrderInvoiceResponse>({
    queryKey: ['order', 'invoice', orderId],
    queryFn: () =>
      ApiClient.get<OrderInvoiceResponse>(`/api/v1/orders/${encodeURIComponent(orderId)}/invoice`),
    enabled: open && Boolean(orderId),
    staleTime: 0,
  });

  if (!open) return null;

  const handlePrint = () => {
    const iframe = printFrameRef.current;
    if (!iframe?.contentWindow) return;
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  };

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const base = (env.apiUrl || '').replace(/\/+$/, '');
      const endpoint = `/api/v1/orders/${encodeURIComponent(orderId)}/invoice.pdf`;
      const url = base
        ? base.endsWith('/api')
          ? `${base.slice(0, -4)}${endpoint}`
          : `${base}${endpoint}`
        : endpoint;

      const token =
        typeof window !== 'undefined' ? localStorage.getItem('taptch_session_token') : null;
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        throw new Error('DOWNLOAD_FAILED');
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${(orderNumber || orderId).replace(/[^A-Za-z0-9_-]/g, '')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      setDownloadError("Couldn't generate the invoice. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tax Invoice Preview"
    >
      <div className="w-full max-w-4xl h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[#DCE2EA]">
        {/* Toolbar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#DCE2EA] bg-[#F3F4F6] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#202C3F] truncate">
              Tax Invoice &middot; #{orderNumber}
            </h2>
            {data?.invoice?.invoiceNumber && (
              <p className="text-[11px] text-[#3B475B] font-mono">
                {data.invoice.invoiceNumber}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={isLoading || isError || !data?.html}
              className="h-9 px-4 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F3F4F6] disabled:opacity-50 text-xs font-medium text-[#202C3F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isLoading || isError || isDownloading}
              className="h-9 px-4 rounded-full bg-[#202C3F] hover:bg-[#151E2C] disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isDownloading ? 'Generating...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="w-9 h-9 rounded-full hover:bg-[#DCE2EA] flex items-center justify-center text-[#3B475B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="px-5 py-2.5 bg-[#ffdad6] border-b border-[#fecaca] text-xs text-[#93000a] flex items-center justify-between gap-2 shrink-0">
            <span>{downloadError}</span>
            <button
              type="button"
              onClick={() => setDownloadError(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-[#E5E7EB] p-4 sm:p-6 flex justify-center">
          {isLoading ? (
            <div className="w-full max-w-[210mm] bg-white rounded-lg p-8 space-y-4 animate-pulse shadow-sm">
              <div className="h-7 w-40 bg-[#E5E7EB] rounded" />
              <div className="h-24 w-full bg-[#F3F4F6] rounded" />
              <div className="h-40 w-full bg-[#F3F4F6] rounded" />
              <div className="h-24 w-64 ml-auto bg-[#E5E7EB] rounded" />
            </div>
          ) : isError ? (
            <div className="m-auto max-w-sm bg-white rounded-2xl border border-[#fecaca] p-6 text-center space-y-3">
              <AlertCircle className="w-7 h-7 text-[#ba1a1a] mx-auto" />
              <p className="text-sm font-semibold text-[#202C3F]">Unable to load tax invoice</p>
              <p className="text-xs text-[#3B475B]">
                {error instanceof Error ? error.message : 'Please try again.'}
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="h-9 px-5 rounded-full bg-[#202C3F] text-white text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : data?.html ? (
            <div className="w-full max-w-[210mm] bg-white shadow-md rounded-sm overflow-hidden">
              <iframe
                ref={printFrameRef}
                title={`Tax Invoice ${orderNumber}`}
                srcDoc={data.html}
                className="w-full min-h-[297mm] border-0 bg-white"
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
