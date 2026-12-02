import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import type { AdminProductRow } from './types';

interface DeleteProductModalProps {
  product: AdminProductRow | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

export function DeleteProductModal({ product, onClose, onDeleted }: DeleteProductModalProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
  }, [product?.id]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ApiClient.delete(`/api/v1/admin/products/${id}`),
    onSuccess: () => {
      setErrorMsg(null);
      onDeleted(`Deleted ${product?.name || 'product'}.`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete product.');
    },
  });

  if (!product) return null;

  return (
    <Modal
      open={Boolean(product)}
      onClose={() => {
        if (!deleteMutation.isPending) onClose();
      }}
      title={`Delete ${product.name}?`}
      subtitle="This product will be removed from the shop and catalogue."
      size="sm"
    >
      <div className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={deleteMutation.isPending}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate(product.id)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#991b1b] px-5 text-xs font-medium text-white hover:bg-[#7f1d1d] disabled:opacity-50"
          >
            {deleteMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {deleteMutation.isPending ? 'Deleting...' : 'Delete Product'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
