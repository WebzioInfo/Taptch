import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Image as ImageIcon, Paintbrush, Pencil } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import { formatInrPrice } from './productValidation';
import type { AdminProductRow } from './types';

interface ProductDetailsModalProps {
  productId: string | null;
  canManage: boolean;
  onClose: () => void;
  onEdit: (product: AdminProductRow) => void;
}

export function ProductDetailsModal({
  productId,
  canManage,
  onClose,
  onEdit,
}: ProductDetailsModalProps) {
  const navigate = useNavigate();

  const detailQuery = useQuery<AdminProductRow>({
    queryKey: ['admin-product-detail', productId],
    enabled: Boolean(productId),
    queryFn: () => ApiClient.get<AdminProductRow>(`/api/v1/admin/products/${productId}`),
  });

  const product = detailQuery.data;

  return (
    <Modal
      open={Boolean(productId)}
      onClose={onClose}
      title={product?.name || 'Product Details'}
      subtitle={
        product
          ? `${product.material.toUpperCase()}${product.finish ? ` · ${product.finish}` : ''}${product.colorName ? ` · ${product.colorName}` : ''}`
          : undefined
      }
      size="md"
    >
      {detailQuery.isLoading ? (
        <div aria-live="polite" className="space-y-4 py-2">
          <div className="h-20 animate-pulse rounded-xl bg-[#F3F4F6]" />
          <div className="h-24 animate-pulse rounded-xl bg-[#F3F4F6]" />
        </div>
      ) : detailQuery.isError || !product ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-center justify-center py-10 text-center"
        >
          <AlertCircle className="h-7 w-7 text-[#991b1b]" />
          <div className="mt-3 text-sm font-semibold text-[#111111]">
            Unable to load product details
          </div>
          <p className="mt-1 text-xs text-[#3B475B]">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'An unexpected error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => detailQuery.refetch()}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4 rounded-xl bg-[#f7f7f5] p-4">
            <div className="flex items-center gap-3.5">
              {product.images?.[0]?.url || product.imageUrl ? (
                <img
                  src={product.images?.[0]?.url || product.imageUrl || ''}
                  alt={product.name}
                  className="h-14 w-14 rounded-xl bg-white object-cover"
                />
              ) : (
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-xl border border-[#e2e4e8] bg-white text-[#9ca3af]">
                  <ImageIcon className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div>
                <div className="font-mono text-lg font-semibold text-[#111111]">
                  {formatInrPrice(product.basePrice)}
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      product.stockStatus === 'IN_STOCK'
                        ? 'bg-[#dcfce7] text-[#166534]'
                        : 'bg-[#fee2e2] text-[#991b1b]'
                    }`}
                  >
                    {product.stockStatus === 'IN_STOCK' ? 'In Stock' : 'Out of Stock'}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3B475B]">
                    {product.isActive ? 'Visible in Shop' : 'Hidden'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              Description
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#111111]">
              {product.description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-[#ececef] pt-4 text-xs">
            <div>
              <div className="text-[#64748B]">Colour</div>
              <div className="mt-1 flex items-center gap-2 font-medium text-[#111111]">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/10"
                  style={{ backgroundColor: product.color || '#111111' }}
                />
                {product.colorName} ({product.color})
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">Material &amp; Finish</div>
              <div className="mt-1 font-medium text-[#111111]">
                {product.material.toUpperCase()}
                {product.finish ? ` · ${product.finish}` : ''}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#ececef] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/studio?productId=${encodeURIComponent(product.id)}`);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
            >
              <Paintbrush className="h-3.5 w-3.5" />
              Customize
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => onEdit(product)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Product
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
