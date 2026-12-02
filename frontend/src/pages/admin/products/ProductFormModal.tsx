import React, { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import {
  formatInrPrice,
  normalizeHexColor,
  validateProductForm,
} from './productValidation';
import type { AdminProductRow, ProductFormValues } from './types';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: AdminProductRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function getInitialValues(product: AdminProductRow | null): ProductFormValues {
  if (!product) {
    return {
      name: '',
      material: 'pvc',
      basePrice: '',
      finish: '',
      colorName: '',
      color: '#111111',
      description: '',
      imageUrl: '',
      stockStatus: 'IN_STOCK',
      isActive: true,
    };
  }
  return {
    name: product.name || '',
    material: product.material === 'metal' ? 'metal' : 'pvc',
    basePrice: String(product.basePrice ?? ''),
    finish: product.finish || '',
    colorName: product.colorName || '',
    color: product.color || '#111111',
    description: product.description || '',
    imageUrl: product.imageUrl || '',
    stockStatus: product.stockStatus === 'OUT_OF_STOCK' ? 'OUT_OF_STOCK' : 'IN_STOCK',
    isActive: Boolean(product.isActive),
  };
}

export function ProductFormModal({
  open,
  editingProduct,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const initialValues = useMemo(() => getInitialValues(editingProduct), [editingProduct]);
  const [values, setValues] = useState<ProductFormValues>(initialValues);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(getInitialValues(editingProduct));
      setTouched({});
      setServerFieldErrors({});
      setServerError(null);
      setConfirmDiscard(false);
    }
  }, [open, editingProduct]);

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialValues),
    [values, initialValues],
  );

  const clientErrors = useMemo(() => validateProductForm(values), [values]);
  const isValid = Object.keys(clientErrors).length === 0;

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: values.name.trim(),
        material: values.material,
        basePrice: Number(values.basePrice),
        finish: values.finish.trim() || undefined,
        colorName: values.colorName.trim(),
        color: normalizeHexColor(values.color),
        description: values.description.trim(),
        imageUrl: values.imageUrl.trim() || (editingProduct ? null : undefined),
        stockStatus: values.stockStatus,
        isActive: values.isActive,
      };
      if (editingProduct) {
        return ApiClient.patch(`/api/v1/admin/products/${editingProduct.id}`, payload);
      }
      return ApiClient.post('/api/v1/admin/products', payload);
    },
    onSuccess: () => {
      setServerError(null);
      setServerFieldErrors({});
      onSaved(editingProduct ? 'Product updated.' : 'Product created.');
    },
    onError: (err) => {
      setServerError(err instanceof Error ? err.message : 'Failed to save product.');
      const details = (err as { details?: Record<string, string | string[]> })?.details;
      if (details && typeof details === 'object') {
        const mapped: Record<string, string> = {};
        Object.entries(details).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setServerFieldErrors(mapped);
      }
    },
  });

  const handleRequestClose = () => {
    if (saveMutation.isPending) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      name: true,
      material: true,
      basePrice: true,
      colorName: true,
      color: true,
      description: true,
      imageUrl: true,
    });
    if (!isValid || saveMutation.isPending) return;
    setServerError(null);
    setServerFieldErrors({});
    saveMutation.mutate();
  };

  const getFieldError = (field: string) =>
    serverFieldErrors[field] || (touched[field] ? clientErrors[field] : undefined);

  const previewHex = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(values.color.trim())
    ? values.color.trim()
    : '#111111';

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      title={editingProduct ? 'Edit Product' : 'Add Product'}
      subtitle={
        editingProduct
          ? `Update ${editingProduct.name}`
          : 'Create a new physical NFC card product.'
      }
      size="lg"
    >
      <div className="flex max-h-[75vh] flex-col">
        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pr-1">
          {/* Live Preview Strip */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#f7f7f5] p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="h-9 w-9 shrink-0 rounded-lg border border-black/10"
                style={{ backgroundColor: previewHex }}
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#111111]">
                  {values.name.trim() || 'Product Name'}
                </div>
                <div className="truncate text-[11px] text-[#5f5e61]">
                  {values.material.toUpperCase()}
                  {values.finish.trim() ? ` · ${values.finish.trim()}` : ''}
                  {values.colorName.trim() ? ` · ${values.colorName.trim()}` : ''}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {values.basePrice ? formatInrPrice(values.basePrice) : '₹0'}
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    values.stockStatus === 'IN_STOCK'
                      ? 'bg-[#dcfce7] text-[#166534]'
                      : 'bg-[#fee2e2] text-[#991b1b]'
                  }`}
                >
                  {values.stockStatus === 'IN_STOCK' ? 'In Stock' : 'Out of Stock'}
                </span>
                <span className="rounded-full bg-[#ececef] px-2 py-0.5 text-[10px] font-medium text-[#5f5e61]">
                  {values.isActive ? 'Visible' : 'Hidden'}
                </span>
              </div>
            </div>
          </div>

          {confirmDiscard && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fef3c7] px-3.5 py-2.5 text-xs text-[#92400e]">
              <span>You have unsaved changes. Discard them?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="rounded-md bg-white px-2.5 py-1 font-medium text-[#111111]"
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md bg-[#111111] px-2.5 py-1 font-medium text-white"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* 1. Name */}
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-[#111111]">
                Name
              </label>
              <input
                id="prod-name"
                type="text"
                disabled={saveMutation.isPending}
                value={values.name}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
                placeholder="e.g. Matte Black NFC Card"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
              {getFieldError('name') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('name')}</p>
              )}
            </div>

            {/* 2. Type */}
            <div>
              <label htmlFor="prod-type" className="block text-xs font-medium text-[#111111]">
                Type
              </label>
              <select
                id="prod-type"
                disabled={saveMutation.isPending}
                value={values.material}
                onChange={(e) =>
                  setValues((v) => ({ ...v, material: e.target.value as 'pvc' | 'metal' }))
                }
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              >
                <option value="pvc">PVC</option>
                <option value="metal">METAL</option>
              </select>
            </div>

            {/* 3. Price (INR) */}
            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-[#111111]">
                Price (INR)
              </label>
              <input
                id="prod-price"
                type="number"
                min={1}
                step="1"
                disabled={saveMutation.isPending}
                value={values.basePrice}
                onBlur={() => setTouched((t) => ({ ...t, basePrice: true }))}
                onChange={(e) => setValues((v) => ({ ...v, basePrice: e.target.value }))}
                placeholder="1499"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
              {getFieldError('basePrice') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('basePrice')}</p>
              )}
            </div>

            {/* 4. Finish */}
            <div>
              <label htmlFor="prod-finish" className="block text-xs font-medium text-[#111111]">
                Finish
              </label>
              <input
                id="prod-finish"
                type="text"
                disabled={saveMutation.isPending}
                value={values.finish}
                onChange={(e) => setValues((v) => ({ ...v, finish: e.target.value }))}
                placeholder="e.g. Matte, Brushed"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
            </div>

            {/* 5. Colour Name */}
            <div>
              <label htmlFor="prod-color-name" className="block text-xs font-medium text-[#111111]">
                Colour Name
              </label>
              <input
                id="prod-color-name"
                type="text"
                disabled={saveMutation.isPending}
                value={values.colorName}
                onBlur={() => setTouched((t) => ({ ...t, colorName: true }))}
                onChange={(e) => setValues((v) => ({ ...v, colorName: e.target.value }))}
                placeholder="e.g. Obsidian Black"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
              {getFieldError('colorName') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('colorName')}</p>
              )}
            </div>

            {/* 6. Colour Hex */}
            <div>
              <label htmlFor="prod-color-hex" className="block text-xs font-medium text-[#111111]">
                Colour Hex
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <span
                  className="h-10 w-10 shrink-0 rounded-xl border border-black/10"
                  style={{ backgroundColor: previewHex }}
                />
                <input
                  id="prod-color-hex"
                  type="text"
                  disabled={saveMutation.isPending}
                  value={values.color}
                  onBlur={() => setTouched((t) => ({ ...t, color: true }))}
                  onChange={(e) => setValues((v) => ({ ...v, color: e.target.value }))}
                  placeholder="#111111"
                  className="h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
                />
              </div>
              {getFieldError('color') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('color')}</p>
              )}
            </div>

            {/* 7. Image URL (optional) */}
            <div>
              <label htmlFor="prod-image-url" className="block text-xs font-medium text-[#111111]">
                Image URL (optional)
              </label>
              <input
                id="prod-image-url"
                type="text"
                disabled={saveMutation.isPending}
                value={values.imageUrl}
                onBlur={() => setTouched((t) => ({ ...t, imageUrl: true }))}
                onChange={(e) => setValues((v) => ({ ...v, imageUrl: e.target.value }))}
                placeholder="/products/matte-black.png"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-xs text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
              {getFieldError('imageUrl') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('imageUrl')}</p>
              )}
            </div>

            {/* 8. Description */}
            <div className="sm:col-span-2">
              <label htmlFor="prod-desc" className="block text-xs font-medium text-[#111111]">
                Description
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                disabled={saveMutation.isPending}
                value={values.description}
                onBlur={() => setTouched((t) => ({ ...t, description: true }))}
                onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
                placeholder="Describe the card finish, durability, and NFC compatibility..."
                className="mt-1.5 w-full rounded-xl bg-[#f7f7f5] p-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
              {getFieldError('description') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('description')}</p>
              )}
            </div>

            {/* 9. Stock Status */}
            <div>
              <label htmlFor="prod-stock" className="block text-xs font-medium text-[#111111]">
                Stock Status
              </label>
              <select
                id="prod-stock"
                disabled={saveMutation.isPending}
                value={values.stockStatus}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    stockStatus: e.target.value as 'IN_STOCK' | 'OUT_OF_STOCK',
                  }))
                }
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              >
                <option value="IN_STOCK">In Stock</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>
            </div>

            {/* 10. Shop Visibility */}
            <div>
              <label htmlFor="prod-visibility" className="block text-xs font-medium text-[#111111]">
                Shop Visibility
              </label>
              <select
                id="prod-visibility"
                disabled={saveMutation.isPending}
                value={values.isActive ? 'VISIBLE' : 'HIDDEN'}
                onChange={(e) =>
                  setValues((v) => ({ ...v, isActive: e.target.value === 'VISIBLE' }))
                }
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              >
                <option value="VISIBLE">Visible in Shop</option>
                <option value="HIDDEN">Hidden from Shop</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleRequestClose}
              disabled={saveMutation.isPending}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || saveMutation.isPending}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-40"
            >
              {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saveMutation.isPending ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
