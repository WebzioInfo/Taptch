import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Eye,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { Modal } from '../../components/ui/modal';
import { useDebouncedValue } from './cards/useAdminCardLookups';
import { DeleteProductModal } from './products/DeleteProductModal';
import { ProductDetailsModal } from './products/ProductDetailsModal';
import { ProductFormModal } from './products/ProductFormModal';
import { formatInrPrice } from './products/productValidation';
import type { AdminProductRow } from './products/types';

type MaterialFilter = 'ALL' | 'pvc' | 'metal';
type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'name_asc' | 'newest';

interface ProductListItemProps {
  product: AdminProductRow;
  canManage: boolean;
  onView: (product: AdminProductRow) => void;
  onEdit: (e: React.MouseEvent, product: AdminProductRow) => void;
  onDelete: (e: React.MouseEvent, product: AdminProductRow) => void;
}

const ProductListItem = memo(function ProductListItem({
  product,
  canManage,
  onView,
  onEdit,
  onDelete,
}: ProductListItemProps) {
  return (
    <div
      onClick={() => onView(product)}
      className="flex cursor-pointer flex-col gap-4 p-4 transition-colors hover:bg-[#f7f7f5] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5"
    >
      <div className="flex min-w-0 items-start gap-4">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-12 w-12 shrink-0 rounded-xl object-cover bg-[#f3f4f5]"
          />
        ) : (
          <span
            className="h-12 w-12 shrink-0 rounded-xl border border-black/10"
            style={{ backgroundColor: product.color || '#111111' }}
          />
        )}

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-[#111111]">{product.name}</h3>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${product.stockStatus === 'IN_STOCK'
                  ? 'bg-[#dcfce7] text-[#166534]'
                  : 'bg-[#fee2e2] text-[#991b1b]'
                }`}
            >
              {product.stockStatus === 'IN_STOCK' ? 'In Stock' : 'Out of Stock'}
            </span>
            <span className="inline-flex items-center rounded-full bg-[#f3f4f5] px-2 py-0.5 text-[10px] font-medium text-[#5f5e61]">
              {product.isActive ? 'Visible' : 'Hidden'}
            </span>
          </div>

          <div className="mt-0.5 text-xs text-[#5f5e61]">
            {product.material.toUpperCase()}
            {product.finish ? ` · ${product.finish}` : ''}
            {product.colorName ? ` · ${product.colorName}` : ''}
          </div>

          <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-[#77777b]">
            {product.description}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:shrink-0 sm:justify-end">
        <div className="font-mono text-sm font-semibold text-[#111111]">
          {formatInrPrice(product.basePrice)}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onView(product);
            }}
            title="View Details"
            aria-label={`View details for ${product.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] transition-colors hover:bg-[#e8e8ea]"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={(e) => onEdit(e, product)}
                title="Edit Product"
                aria-label={`Edit ${product.name}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] transition-colors hover:bg-[#e8e8ea]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => onDelete(e, product)}
                title="Delete Product"
                aria-label={`Delete ${product.name}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#991b1b] transition-colors hover:bg-[#fee2e2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export function AdminProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('products.manage');

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const rawMaterial = searchParams.get('material') || 'ALL';
  const materialFilter: MaterialFilter =
    rawMaterial === 'pvc' || rawMaterial === 'metal' ? rawMaterial : 'ALL';
  const sortOption = (searchParams.get('sort') as SortOption) || 'featured';

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProductRow | null>(null);
  const [detailsProductId, setDetailsProductId] = useState<string | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<AdminProductRow | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updateFilterParam = useCallback(
    (updates: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, value]) => {
            if (!value || value === 'ALL' || value === 'featured') {
              next.delete(key);
            } else {
              next.set(key, value);
            }
          });
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    const currentQ = searchParams.get('q') || '';
    if (debouncedSearch !== currentQ) {
      updateFilterParam({ q: debouncedSearch || null });
    }
  }, [debouncedSearch, searchParams, updateFilterParam]);

  const productsQuery = useQuery<{ items: AdminProductRow[]; total?: number }>({
    queryKey: ['admin-products'],
    staleTime: 60 * 1000,
    queryFn: () => ApiClient.get('/api/v1/admin/products'),
  });

  const invalidateAllProductQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    queryClient.invalidateQueries({ queryKey: ['admin-product-detail'] });
    queryClient.invalidateQueries({ queryKey: ['admin-products-lookup'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['nfc-cards'] });
    queryClient.invalidateQueries({ queryKey: ['product-detail'] });
    queryClient.invalidateQueries({ queryKey: ['studio-products'] });
  }, [queryClient]);

  const allItems = productsQuery.data?.items || [];

  const filteredItems = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    const filtered = allItems.filter((p) => {
      if (materialFilter !== 'ALL' && p.material !== materialFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.colorName || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    if (sortOption === 'price_asc') {
      sorted.sort((a, b) => Number(a.basePrice) - Number(b.basePrice));
    } else if (sortOption === 'price_desc') {
      sorted.sort((a, b) => Number(b.basePrice) - Number(a.basePrice));
    } else if (sortOption === 'name_asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortOption === 'newest') {
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
      );
    }
    return sorted;
  }, [allItems, debouncedSearch, materialFilter, sortOption]);

  const hasActiveFilters = Boolean(debouncedSearch) || materialFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const handleView = useCallback((product: AdminProductRow) => {
    setDetailsProductId(product.id);
  }, []);

  const handleEdit = useCallback((e: React.MouseEvent, product: AdminProductRow) => {
    e.stopPropagation();
    setEditingProduct(product);
    setFormOpen(true);
  }, []);

  const handleDelete = useCallback((e: React.MouseEvent, product: AdminProductRow) => {
    e.stopPropagation();
    setDeletingProduct(product);
  }, []);

  return (
        <div className="w-full">
          <div className="w-full">
            {/* Editorial Header */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
                  Products
                </h1>
                <p className="mt-1 text-sm text-[#5f5e61]">
                  Manage the NFC Card Catalogue, pricing, finishes, stock, and shop visibility
                </p>
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setFormOpen(true);
                  }}
                  className="hidden h-10 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d] md:inline-flex"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Product
                </button>
              )}
            </header>

            {/* Filter Bar */}
            <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777b]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search products by name, colour, or description..."
                  aria-label="Search products"
                  className="h-10 w-full rounded-xl bg-white pl-10 pr-3 text-sm text-[#111111] placeholder:text-[#77777b] focus:outline-none focus:ring-1 focus:ring-[#111111]"
                />
              </div>

              {/* Mobile Filters Trigger */}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-medium text-[#111111] md:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters &amp; Sort
              </button>

              {/* Desktop Type Chips & Sort */}
              <div className="hidden items-center gap-2.5 md:flex">
                <div className="inline-flex rounded-xl bg-white p-1">
                  {(['ALL', 'pvc', 'metal'] as const).map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => updateFilterParam({ material: mat })}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${materialFilter === mat
                          ? 'bg-[#111111] text-white'
                          : 'text-[#5f5e61] hover:text-[#111111]'
                        }`}
                    >
                      {mat === 'ALL' ? 'All' : mat.toUpperCase()}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Sort products"
                  value={sortOption}
                  onChange={(e) => updateFilterParam({ sort: e.target.value })}
                  className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
                >
                  <option value="featured">Featured</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name_asc">Name: A to Z</option>
                  <option value="newest">Newest</option>
                </select>
              </div>
            </div>

            {/* Main Content Surface */}
            <div className="mt-6 overflow-hidden rounded-2xl bg-white">
              {productsQuery.isLoading ? (
                <div aria-live="polite" className="divide-y divide-[#ececef] p-4 sm:p-6">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between py-4">
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 animate-pulse rounded-xl bg-[#ececef]" />
                        <div className="space-y-2">
                          <div className="h-3.5 w-40 animate-pulse rounded bg-[#ececef]" />
                          <div className="h-3 w-64 animate-pulse rounded bg-[#f3f4f5]" />
                        </div>
                      </div>
                      <div className="h-5 w-16 animate-pulse rounded bg-[#f3f4f5]" />
                    </div>
                  ))}
                </div>
              ) : productsQuery.isError ? (
                <div
                  role="alert"
                  className="flex flex-col items-center justify-center px-6 py-16 text-center"
                >
                  <AlertCircle className="h-8 w-8 text-[#991b1b]" />
                  <h2 className="mt-3 text-base font-semibold text-[#111111]">
                    Unable to load products
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                    {productsQuery.error instanceof Error
                      ? productsQuery.error.message
                      : 'An unexpected error occurred while fetching products.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => productsQuery.refetch()}
                    className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                  >
                    Try again
                  </button>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <Package className="h-8 w-8 text-[#77777b]" />
                  <h2 className="mt-3 text-base font-semibold text-[#111111]">
                    {hasActiveFilters ? 'No matching products' : 'No products in catalogue'}
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                    {hasActiveFilters
                      ? 'Try adjusting your search or type filter.'
                      : 'Add your first NFC card product to publish it to the shop.'}
                  </p>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                    >
                      Clear filters
                    </button>
                  ) : (
                    canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(null);
                          setFormOpen(true);
                        }}
                        className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Product
                      </button>
                    )
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#ececef]">
                  {filteredItems.map((product) => (
                    <ProductListItem
                      key={product.id}
                      product={product}
                      canManage={canManage}
                      onView={handleView}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Sticky Bottom Add Product Button */}
          {canManage && (
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#ececef] bg-white px-4 py-3 md:hidden">
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setFormOpen(true);
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#111111] text-xs font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>
          )}

          {/* Mobile Filters Modal */}
          <Modal
            open={mobileFiltersOpen}
            onClose={() => setMobileFiltersOpen(false)}
            title="Filter & Sort Products"
            size="sm"
          >
            <div className="space-y-4">
              <div>
                <label htmlFor="m-prod-type" className="block text-xs font-medium text-[#111111]">
                  Type
                </label>
                <select
                  id="m-prod-type"
                  value={materialFilter}
                  onChange={(e) => updateFilterParam({ material: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
                >
                  <option value="ALL">All Types</option>
                  <option value="pvc">PVC</option>
                  <option value="metal">METAL</option>
                </select>
              </div>

              <div>
                <label htmlFor="m-prod-sort" className="block text-xs font-medium text-[#111111]">
                  Sort by
                </label>
                <select
                  id="m-prod-sort"
                  value={sortOption}
                  onChange={(e) => updateFilterParam({ sort: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
                >
                  <option value="featured">Featured</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name_asc">Name: A to Z</option>
                  <option value="newest">Newest</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClearFilters();
                    setMobileFiltersOpen(false);
                  }}
                  className="inline-flex h-10 items-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111]"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white"
                >
                  Apply
                </button>
              </div>
            </div>
          </Modal>

          {/* Modals */}
          <ProductFormModal
            open={formOpen}
            editingProduct={editingProduct}
            onClose={() => setFormOpen(false)}
            onSaved={(msg) => {
              setFormOpen(false);
              invalidateAllProductQueries();
              showToast(msg);
            }}
          />

          <ProductDetailsModal
            productId={detailsProductId}
            canManage={canManage}
            onClose={() => setDetailsProductId(null)}
            onEdit={(prod) => {
              setDetailsProductId(null);
              setEditingProduct(prod);
              setFormOpen(true);
            }}
          />

          <DeleteProductModal
            product={deletingProduct}
            onClose={() => setDeletingProduct(null)}
            onDeleted={(msg) => {
              setDeletingProduct(null);
              invalidateAllProductQueries();
              showToast(msg);
            }}
          />

          {/* Bottom-center Toast */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white shadow-lg md:bottom-6"
            >
              {toast}
            </div>
          )}
        </div>
        );
}
