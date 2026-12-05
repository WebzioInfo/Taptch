import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  LayoutTemplate,
  RefreshCw,
  Plus,
  Search,
  List as ListIcon,
  LayoutGrid,
  Eye,
  Pencil,
  Copy,
  Ban,
  Trash2,
  MoreHorizontal,
  AlertCircle,
  CheckCircle2,
  FilterX,
  X,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { Button } from '../../components/ui/button';
import {
  TEMPLATE_CATEGORIES,
  type TemplateRow,
  type TemplatesResponse,
} from '../../components/admin/templates/templateTypes';
import { TemplateWorkspaceModal } from '../../components/admin/templates/TemplateWorkspaceModal';
import { TemplatePreviewModal } from '../../components/admin/templates/TemplatePreviewModal';
import {
  DeleteTemplateModal,
  DisableTemplateModal,
} from '../../components/admin/templates/TemplateConfirmModals';

const VIEW_STORAGE_KEY = 'taptch_admin_templates_view';
const PAGE_SIZE = 10;

function formatUpdatedDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCompatibility(type: TemplateRow['templateType']) {
  if (type === 'BOTH') return 'Both';
  if (type === 'BUSINESS') return 'Business';
  return 'Personal';
}

function TemplateMiniSwatch({ row }: { row: TemplateRow }) {
  const bg = row.defaultColors?.background || '#121216';
  const surface = row.defaultColors?.surface || '#27272a';
  const primary = row.defaultColors?.primary || '#ffffff';
  const isEditorial = row.category === 'editorial' || row.category === 'serif';

  return (
    <div
      className="w-9 h-9 rounded-lg border border-[#e1e3e4] flex items-center justify-center shrink-0 overflow-hidden"
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      {isEditorial ? (
        <span className="font-editorial-accent italic text-xs" style={{ color: primary }}>
          Aa
        </span>
      ) : (
        <span
          className="w-4 h-3 rounded-[3px] border"
          style={{
            backgroundColor: surface,
            borderColor: `${primary}55`,
          }}
        />
      )}
    </div>
  );
}

function TemplateStatusPill({ row }: { row: TemplateRow }) {
  if (row.status === 'DRAFT') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[11px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-[#d97706]" />
        Draft
      </span>
    );
  }
  if (!row.isActive || row.status === 'INACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f3f4f5] text-[#5f5e61] text-[11px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-[#77777b]" />
        Inactive
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#166534] text-[11px] font-medium">
      <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
      Published
    </span>
  );
}

export function AdminTemplatesPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_STORAGE_KEY);
      return saved === 'grid' ? 'grid' : 'list';
    } catch {
      return 'list';
    }
  });

  const initialQ = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [category, setCategory] = useState('ALL');
  const [accountType, setAccountType] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('updated_desc');
  const [page, setPage] = useState(1);

  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);
  const [disableTarget, setDisableTarget] = useState<TemplateRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateRow | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileSheetRow, setMobileSheetRow] = useState<TemplateRow | null>(null);

  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null && qParam !== searchInput) {
      setSearchInput(qParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {
      // Ignore storage errors
    }
  }, [viewMode]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (debouncedQ) params.set('q', debouncedQ);
    if (category !== 'ALL') params.set('category', category);
    if (accountType !== 'ALL') params.set('accountType', accountType);
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (sortBy !== 'updated_desc') params.set('sort', sortBy);
    params.set('page', String(page));
    params.set('pageSize', String(PAGE_SIZE));
    return params.toString();
  }, [debouncedQ, category, accountType, statusFilter, sortBy, page]);

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<TemplatesResponse>({
    queryKey: ['admin', 'templates', queryParams],
    queryFn: () => ApiClient.get<TemplatesResponse>(`/api/v1/admin/templates?${queryParams}`),
  });

  const invalidateTemplates = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'templates'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'template-detail'] });
  };

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => ApiClient.post(`/api/v1/admin/templates/${id}/duplicate`, {}),
    onSuccess: () => {
      invalidateTemplates();
      setToast({ kind: 'success', text: 'Template duplicated as a new Draft (v1).' });
    },
    onError: (err) => {
      setToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to duplicate template.',
      });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (row: TemplateRow) =>
      ApiClient.patch(`/api/v1/admin/templates/${row.id}`, {
        isActive: !row.isActive || row.status === 'INACTIVE',
      }),
    onSuccess: (_res, row) => {
      const enabling = !row.isActive || row.status === 'INACTIVE';
      setDisableTarget(null);
      setConfirmError(null);
      invalidateTemplates();
      setToast({
        kind: 'success',
        text: enabling
          ? `Enabled "${row.name}" in Profile Studio.`
          : `Disabled "${row.name}". Existing profiles remain intact.`,
      });
    },
    onError: (err) => {
      setConfirmError(err instanceof Error ? err.message : 'Failed to update template state.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ApiClient.delete(`/api/v1/admin/templates/${id}`),
    onSuccess: () => {
      setDeleteTarget(null);
      setConfirmError(null);
      invalidateTemplates();
      setToast({ kind: 'success', text: 'Template archived and removed from active lists.' });
    },
    onError: (err) => {
      setConfirmError(err instanceof Error ? err.message : 'Failed to delete template.');
    },
  });

  const items = data?.items || [];
  const total = data?.total || 0;
  const stats = data?.stats;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasActiveFilters =
    Boolean(debouncedQ) ||
    category !== 'ALL' ||
    accountType !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearAllFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    setCategory('ALL');
    setAccountType('ALL');
    setStatusFilter('ALL');
    setSortBy('updated_desc');
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingTemplateId(null);
    setWorkspaceOpen(true);
  };

  const openEditModal = (id: string) => {
    setOpenMenuId(null);
    setMobileSheetRow(null);
    setEditingTemplateId(id);
    setWorkspaceOpen(true);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={<>
          Profile <span className="">Templates</span>
        </>}
        action={<div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 sm:mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button variant="primary" onClick={openCreateModal}>
            <Plus className="w-4 h-4 mr-1.5" />
            <span className="hidden sm:inline">Create New Template</span>
            <span className="sm:hidden">Create</span>
          </Button>
        </div>} subtitle={''} />

      {toast && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${toast.kind === 'success'
            ? 'bg-[#dcfce7] border-[#bbf7d0] text-[#166534]'
            : 'bg-[#ffdad6] border-[#fecaca] text-[#93000a]'
            }`}
        >
          <div className="flex items-center gap-2">
            {toast.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-60 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )
      }

      {/* Slim Inline Stats Strip */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5f5e61] py-1">
        {[
          {
            label: 'Total',
            value: stats?.total ?? 0,
            active: statusFilter === 'ALL' && accountType === 'ALL',
            onClick: () => {
              setStatusFilter('ALL');
              setAccountType('ALL');
              setPage(1);
            },
          },
          {
            label: 'Published',
            value: stats?.active ?? 0,
            active: statusFilter === 'PUBLISHED',
            onClick: () => {
              setStatusFilter(statusFilter === 'PUBLISHED' ? 'ALL' : 'PUBLISHED');
              setPage(1);
            },
          },
          {
            label: 'Inactive',
            value: stats?.inactive ?? 0,
            active: statusFilter === 'INACTIVE',
            onClick: () => {
              setStatusFilter(statusFilter === 'INACTIVE' ? 'ALL' : 'INACTIVE');
              setPage(1);
            },
          },
          {
            label: 'Drafts',
            value: stats?.draft ?? 0,
            active: statusFilter === 'DRAFT',
            onClick: () => {
              setStatusFilter(statusFilter === 'DRAFT' ? 'ALL' : 'DRAFT');
              setPage(1);
            },
          },
          {
            label: 'Personal',
            value: stats?.personal ?? 0,
            active: accountType === 'PERSONAL',
            onClick: () => {
              setAccountType(accountType === 'PERSONAL' ? 'ALL' : 'PERSONAL');
              setPage(1);
            },
          },
          {
            label: 'Business',
            value: stats?.business ?? 0,
            active: accountType === 'BUSINESS',
            onClick: () => {
              setAccountType(accountType === 'BUSINESS' ? 'ALL' : 'BUSINESS');
              setPage(1);
            },
          },
        ].map((stat, idx) => (
          <React.Fragment key={stat.label}>
            {idx > 0 && <span className="text-[#c7c6ca] select-none">·</span>}
            <button
              type="button"
              onClick={stat.onClick}
              className={`inline-flex items-center gap-1 transition-colors hover:text-[#191c1d] ${stat.active ? 'text-[#191c1d] underline underline-offset-4' : ''
                }`}
            >
              <span>{stat.label}</span>
              <strong className="font-semibold text-[#191c1d] tabular-nums">{stat.value}</strong>
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Stitch Pill Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#77777b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search templates..."
              className="w-full h-10 pl-10 pr-4 rounded-full border border-[#e1e3e4] bg-white text-xs text-[#191c1d] placeholder:text-[#77777b] focus:border-[#000000]"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="h-10 rounded-full border border-[#e1e3e4] bg-white px-4 text-xs font-medium text-[#191c1d]"
          >
            <option value="ALL">Category: All</option>
            {TEMPLATE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                Category: {c.label}
              </option>
            ))}
          </select>

          <select
            value={accountType}
            onChange={(e) => {
              setAccountType(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by account compatibility"
            className="h-10 rounded-full border border-[#e1e3e4] bg-white px-4 text-xs font-medium text-[#191c1d]"
          >
            <option value="ALL">Account: All</option>
            <option value="PERSONAL">Account: Personal</option>
            <option value="BUSINESS">Account: Business</option>
            <option value="BOTH">Account: Both</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-10 rounded-full border border-[#e1e3e4] bg-white px-4 text-xs font-medium text-[#191c1d]"
          >
            <option value="ALL">Status: All</option>
            <option value="PUBLISHED">Status: Published</option>
            <option value="INACTIVE">Status: Inactive</option>
            <option value="DRAFT">Status: Draft</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            aria-label="Sort templates"
            className="h-10 rounded-full border border-[#e1e3e4] bg-white px-4 text-xs font-medium text-[#191c1d]"
          >
            <option value="updated_desc">Sort: Recently Updated</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="most_used">Sort: Most Used</option>
          </select>
        </div>

        <div className="hidden md:inline-flex items-center rounded-full border border-[#e1e3e4] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${viewMode === 'list'
              ? 'bg-[#000000] text-white'
              : 'text-[#5f5e61] hover:text-[#191c1d]'
              }`}
            aria-label="List view"
          >
            <ListIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${viewMode === 'grid'
              ? 'bg-[#000000] text-white'
              : 'text-[#5f5e61] hover:text-[#191c1d]'
              }`}
            aria-label="Grid view"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      {
        isLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="bg-white border border-[#e1e3e4] rounded-2xl overflow-hidden">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 px-5 flex items-center justify-between gap-4 border-b border-[#e1e3e4]/60 last:border-b-0"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-9 h-9 rounded-full bg-[#edeeef]" />
                    <div className="h-3.5 w-44 rounded-full bg-[#edeeef]" />
                  </div>
                  <div className="h-3.5 w-16 rounded-full bg-[#f3f4f5]" />
                  <div className="h-5 w-20 rounded-full bg-[#f3f4f5]" />
                  <div className="h-3.5 w-14 rounded-full bg-[#f3f4f5]" />
                  <div className="h-5 w-20 rounded-full bg-[#edeeef]" />
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#edeeef]" />
                    <div className="w-7 h-7 rounded-full bg-[#edeeef]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : isError ? (
          <div className="bg-white border border-[#fecaca] rounded-2xl p-12 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-[#ba1a1a] mx-auto" />
            <h3 className="text-sm font-semibold text-[#191c1d]">Failed to load templates</h3>
            <p className="text-xs text-[#5f5e61] max-w-sm mx-auto">
              {error instanceof Error ? error.message : 'Unable to reach template registry.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-[#e1e3e4] rounded-2xl p-14 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#f3f4f5] flex items-center justify-center text-[#5f5e61] mx-auto">
              {hasActiveFilters ? (
                <FilterX className="w-5 h-5" />
              ) : (
                <LayoutTemplate className="w-5 h-5" />
              )}
            </div>
            <h3 className="text-base font-semibold text-[#191c1d]">
              {hasActiveFilters ? 'No results for the filters' : 'No templates yet'}
            </h3>
            <p className="text-xs text-[#5f5e61] max-w-sm mx-auto">
              {hasActiveFilters
                ? 'Try adjusting your search or filter criteria.'
                : 'Create your first profile template to get started.'}
            </p>
            <div className="pt-2">
              {hasActiveFilters ? (
                <Button variant="outline" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button variant="primary" onClick={openCreateModal}>
                  Create New Template
                </Button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Compact List */}
            <div className="md:hidden bg-white border border-[#e1e3e4] rounded-2xl divide-y divide-[#e1e3e4]/70">
              {items.map((row) => {
                const dotColor =
                  row.status === 'PUBLISHED' && row.isActive
                    ? 'bg-[#16a34a]'
                    : row.status === 'DRAFT'
                      ? 'bg-[#d97706]'
                      : 'bg-[#77777b]';
                return (
                  <div key={row.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TemplateMiniSwatch row={row} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#191c1d] truncate">{row.name}</p>
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                        </div>
                        <p className="text-xs text-[#5f5e61] mt-0.5">
                          {formatCompatibility(row.templateType)} · {row.usageCount ?? 0} profiles
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileSheetRow(row)}
                      className="p-2 rounded-full text-[#5f5e61] hover:bg-[#f3f4f5]"
                      aria-label={`Actions for ${row.name}`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Desktop List View */}
            {viewMode === 'list' ? (
              <div className="hidden md:block bg-white border border-[#e1e3e4] rounded-2xl overflow-visible">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e1e3e4] text-[11px] font-medium uppercase tracking-[0.06em] text-[#5f5e61]">
                        <th className="py-3.5 px-5">Template</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Compatibility</th>
                        <th className="py-3.5 px-4">Version</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Updated</th>
                        <th className="py-3.5 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e1e3e4]/70 text-sm">
                      {items.map((row) => (
                        <tr
                          key={row.id}
                          className="h-14 hover:bg-[#f8f9fa] transition-colors"
                        >
                          <td className="py-3 px-5 max-w-sm">
                            <div className="flex items-center gap-3">
                              <TemplateMiniSwatch row={row} />
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#191c1d] truncate">
                                  {row.name}
                                </p>
                                <p className="text-xs text-[#5f5e61] line-clamp-1">
                                  {row.description}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#46464a] capitalize">
                            {row.category}
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex px-2.5 py-0.5 rounded-full border border-[#e1e3e4] bg-white text-[11px] font-medium text-[#46464a]">
                              {formatCompatibility(row.templateType)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#46464a] tabular-nums">
                            v{row.publishedVersion || row.currentVersion} · {row.usageCount ?? 0}{' '}
                            profiles
                          </td>
                          <td className="py-3 px-4">
                            <TemplateStatusPill row={row} />
                          </td>
                          <td className="py-3 px-4 text-xs text-[#5f5e61] whitespace-nowrap">
                            {formatUpdatedDate(row.updatedAt)}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <div className="inline-flex items-center gap-1 relative">
                              <button
                                type="button"
                                onClick={() => openEditModal(row.id)}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-[#5f5e61] hover:text-[#191c1d] hover:bg-[#edeeef] transition-colors"
                                title="Edit template"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewTemplateId(row.id)}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-[#5f5e61] hover:text-[#191c1d] hover:bg-[#edeeef] transition-colors"
                                title="Preview template"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId(openMenuId === row.id ? null : row.id)
                                }
                                className="w-8 h-8 rounded-full flex items-center justify-center text-[#5f5e61] hover:text-[#191c1d] hover:bg-[#edeeef] transition-colors"
                                title="More actions"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              {openMenuId === row.id && (
                                <div className="absolute right-0 top-9 z-30 w-44 rounded-2xl border border-[#e1e3e4] bg-white shadow-xl py-1.5 text-left text-xs">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(row.id)}
                                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[#191c1d] hover:bg-[#f3f4f5]"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      duplicateMutation.mutate(row.id);
                                    }}
                                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[#191c1d] hover:bg-[#f3f4f5]"
                                  >
                                    <Copy className="w-3.5 h-3.5" /> Duplicate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setConfirmError(null);
                                      setDisableTarget(row);
                                    }}
                                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[#191c1d] hover:bg-[#f3f4f5]"
                                  >
                                    <Ban className="w-3.5 h-3.5" />{' '}
                                    {!row.isActive || row.status === 'INACTIVE'
                                      ? 'Enable'
                                      : 'Disable'}
                                  </button>
                                  <div className="my-1 border-t border-[#e1e3e4]" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setConfirmError(null);
                                      setDeleteTarget(row);
                                    }}
                                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[#ba1a1a] hover:bg-[#ffdad6]/40"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Stitch Grid View */
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {items.map((row) => {
                  const bg = row.defaultColors?.background || '#121216';
                  const surface = row.defaultColors?.surface || '#27272a';
                  const accent = row.defaultColors?.primary || '#ffffff';
                  const dotColor =
                    row.status === 'PUBLISHED' && row.isActive
                      ? 'bg-[#16a34a]'
                      : row.status === 'DRAFT'
                        ? 'bg-[#d97706]'
                        : 'bg-[#77777b]';

                  return (
                    <div
                      key={row.id}
                      className="bg-white border border-[#e1e3e4] rounded-2xl overflow-hidden flex flex-col group hover:border-[#c7c6ca] transition-colors"
                    >
                      {/* Miniature Wireframe Thumbnail */}
                      <div
                        className="h-40 p-4 flex flex-col justify-between relative"
                        style={{ backgroundColor: bg }}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: surface, border: `1px solid ${accent}40` }}
                          />
                          <div className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                            <span className="w-1.5 h-1.5 rounded-full opacity-40" style={{ backgroundColor: accent }} />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div
                            className="h-1.5 w-20 rounded-full"
                            style={{ backgroundColor: accent, opacity: 0.7 }}
                          />
                          <div
                            className="h-1.5 w-12 rounded-full"
                            style={{ backgroundColor: accent, opacity: 0.35 }}
                          />
                        </div>

                        {/* Hover Overlay Actions */}
                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewTemplateId(row.id)}
                            className="h-8 px-3.5 rounded-full bg-white text-[#191c1d] text-xs font-medium hover:bg-[#f3f4f5] transition-colors"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row.id)}
                            className="h-8 px-3.5 rounded-full bg-[#000000] text-white text-xs font-medium border border-white/25 hover:bg-[#1c1b1c] transition-colors"
                          >
                            Edit
                          </button>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[13px] font-semibold text-[#191c1d] truncate">
                            {row.name}
                          </h3>
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#5f5e61]">
                          <span>{formatCompatibility(row.templateType)}</span>
                          <span className="tabular-nums">{row.usageCount ?? 0} profiles</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Footer */}
            <div className="flex items-center justify-between gap-3 pt-1 text-xs text-[#5f5e61]">
              <span>
                Page {page} of {totalPages} · {total} total
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )
      }

      {/* Mobile Bottom Action Sheet */}
      {
        mobileSheetRow && (
          <div
            className="fixed inset-0 z-50 md:hidden bg-black/45 flex items-end"
            onClick={() => setMobileSheetRow(null)}
          >
            <div
              className="w-full bg-white rounded-t-3xl p-5 pb-7 space-y-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#c7c6ca] mx-auto mb-3" />
              <div className="flex items-center justify-between pb-3 border-b border-[#e1e3e4]">
                <div>
                  <p className="text-[11px] text-[#5f5e61] font-medium">Template Actions</p>
                  <p className="text-base font-semibold text-[#191c1d]">{mobileSheetRow.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheetRow(null)}
                  className="w-8 h-8 rounded-full bg-[#f3f4f5] flex items-center justify-center text-[#5f5e61]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = mobileSheetRow.id;
                  setMobileSheetRow(null);
                  setPreviewTemplateId(id);
                }}
                className="w-full px-3 py-3 rounded-xl flex items-center gap-3 text-sm text-[#191c1d] hover:bg-[#f3f4f5]"
              >
                <Eye className="w-4 h-4 text-[#5f5e61]" /> Preview
              </button>
              <button
                type="button"
                onClick={() => openEditModal(mobileSheetRow.id)}
                className="w-full px-3 py-3 rounded-xl flex items-center gap-3 text-sm text-[#191c1d] hover:bg-[#f3f4f5]"
              >
                <Pencil className="w-4 h-4 text-[#5f5e61]" /> Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = mobileSheetRow.id;
                  setMobileSheetRow(null);
                  duplicateMutation.mutate(id);
                }}
                className="w-full px-3 py-3 rounded-xl flex items-center gap-3 text-sm text-[#191c1d] hover:bg-[#f3f4f5]"
              >
                <Copy className="w-4 h-4 text-[#5f5e61]" /> Duplicate
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = mobileSheetRow;
                  setMobileSheetRow(null);
                  setConfirmError(null);
                  setDisableTarget(target);
                }}
                className="w-full px-3 py-3 rounded-xl flex items-center gap-3 text-sm text-[#191c1d] hover:bg-[#f3f4f5]"
              >
                <Ban className="w-4 h-4 text-[#5f5e61]" />{' '}
                {!mobileSheetRow.isActive || mobileSheetRow.status === 'INACTIVE'
                  ? 'Enable'
                  : 'Disable'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = mobileSheetRow;
                  setMobileSheetRow(null);
                  setConfirmError(null);
                  setDeleteTarget(target);
                }}
                className="w-full px-3 py-3 rounded-xl flex items-center gap-3 text-sm text-[#ba1a1a] hover:bg-[#ffdad6]/40"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </div>
        )
      }

      <TemplateWorkspaceModal
        open={workspaceOpen}
        editingTemplateId={editingTemplateId}
        onClose={() => setWorkspaceOpen(false)}
        onSaved={(message) => {
          setWorkspaceOpen(false);
          invalidateTemplates();
          setToast({ kind: 'success', text: message });
        }}
      />

      <TemplatePreviewModal
        templateId={previewTemplateId}
        onClose={() => setPreviewTemplateId(null)}
        onEdit={(id) => openEditModal(id)}
      />

      <DisableTemplateModal
        target={disableTarget}
        isSubmitting={toggleActiveMutation.isPending}
        error={confirmError}
        onClose={() => {
          setDisableTarget(null);
          setConfirmError(null);
        }}
        onConfirm={(row) => toggleActiveMutation.mutate(row)}
      />

      <DeleteTemplateModal
        target={deleteTarget}
        isSubmitting={deleteMutation.isPending}
        error={confirmError}
        onClose={() => {
          setDeleteTarget(null);
          setConfirmError(null);
        }}
        onConfirm={(row) => deleteMutation.mutate(row.id)}
      />
    </div >
  );
}
