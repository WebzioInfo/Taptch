import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LayoutTemplate,
  RefreshCw,
  AlertCircle,
  Plus,
  Eye,
  Pencil,
  Copy,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { DataTable, type ColumnDef } from '../../components/ui/data-table';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';
import { Modal } from '../../components/ui/modal';
import {
  TemplateStudioModal,
  type AdminTemplateDetail,
} from '../../components/admin/TemplateStudioModal';
import { AdminTemplatePreviewModal } from '../../components/admin/AdminTemplatePreviewModal';

interface TemplateRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  templateType: 'PERSONAL' | 'BUSINESS' | 'BOTH';
  supportedProfileTypes: string[];
  thumbnailUrl: string;
  tags?: string[];
  status: 'DRAFT' | 'PUBLISHED' | 'INACTIVE';
  isActive: boolean;
  templateSource?: 'builtin' | 'custom_html';
  currentVersion: number;
  publishedVersion?: number | null;
  usageCount?: number;
  createdAt: string;
  updatedAt: string;
}

interface TemplatesStats {
  total: number;
  active: number;
  inactive: number;
  draft: number;
  personal: number;
  business: number;
}

interface TemplatesResponse {
  items: TemplateRow[];
  total: number;
  page: number;
  pageSize: number;
  stats?: TemplatesStats;
}

export function AdminTemplatesPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('ALL');
  const [accountTypeFilter, setAccountTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [studioOpen, setStudioOpen] = useState(false);
  const [editTargetId, setEditTargetId] = useState<string | null>(null);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateRow | null>(null);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const { data, isLoading, isFetching, isError, error, refetch } = useQuery<TemplatesResponse>({
      queryKey: ['admin-templates', q, category, accountTypeFilter, statusFilter, page],
      queryFn: () => {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (category !== 'ALL') params.set('category', category);
        if (accountTypeFilter !== 'ALL') params.set('accountType', accountTypeFilter);
        if (statusFilter !== 'ALL') params.set('status', statusFilter);
        params.set('page', String(page));
        params.set('pageSize', '20');
        return ApiClient.get<TemplatesResponse>(`/api/v1/admin/templates?${params.toString()}`);
      },
    });

    const { data: previewDetail, isLoading: previewLoading } = useQuery<AdminTemplateDetail>({
      queryKey: ['admin-template-detail', previewTemplateId],
      queryFn: () => ApiClient.get<AdminTemplateDetail>(`/api/v1/admin/templates/${previewTemplateId}`),
      enabled: Boolean(previewTemplateId),
    });

    const { data: editDetail, isLoading: editLoading } = useQuery<AdminTemplateDetail>({
      queryKey: ['admin-template-detail', editTargetId],
      queryFn: () => ApiClient.get<AdminTemplateDetail>(`/api/v1/admin/templates/${editTargetId}`),
      enabled: Boolean(studioOpen && editTargetId),
    });

    const invalidateAll = () => {
      queryClient.invalidateQueries({ queryKey: ['admin-templates'] });
      queryClient.invalidateQueries({ queryKey: ['admin-template-detail'] });
      queryClient.invalidateQueries({ queryKey: ['studio-templates'] });
    };

    const toggleMutation = useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        ApiClient.patch(`/api/v1/admin/templates/${id}`, { isActive }),
      onSuccess: (_res, vars) => {
        setErrorMsg(null);
        setSuccessMsg(vars.isActive ? 'Template enabled.' : 'Template disabled.');
        invalidateAll();
      },
      onError: (err: Error) => setErrorMsg(err.message || 'Failed to update template.'),
    });

    const publishMutation = useMutation({
      mutationFn: ({ id, versionNumber }: { id: string; versionNumber?: number }) =>
        ApiClient.post(`/api/v1/admin/templates/${id}/publish`, { versionNumber }),
      onSuccess: () => {
        setErrorMsg(null);
        setSuccessMsg('Template published and available in Profile Studio.');
        invalidateAll();
      },
      onError: (err: Error) => setErrorMsg(err.message || 'Failed to publish template.'),
    });

    const duplicateMutation = useMutation({
      mutationFn: (id: string) => ApiClient.post(`/api/v1/admin/templates/${id}/duplicate`, {}),
      onSuccess: () => {
        setErrorMsg(null);
        setSuccessMsg('Template duplicated as a new draft.');
        invalidateAll();
      },
      onError: (err: Error) => setErrorMsg(err.message || 'Failed to duplicate template.'),
    });

    const deleteMutation = useMutation({
      mutationFn: (id: string) => ApiClient.delete(`/api/v1/admin/templates/${id}`),
      onSuccess: () => {
        setErrorMsg(null);
        setDeleteTarget(null);
        setSuccessMsg('Template deleted.');
        invalidateAll();
      },
      onError: (err: Error) => {
        setDeleteTarget(null);
        setErrorMsg(err.message || 'Failed to delete template.');
      },
    });

      const handleOpenEdit = (row: TemplateRow) => {
        setErrorMsg(null);
        setEditTargetId(row.id);
        setStudioOpen(true);
      };

      const stats = data?.stats;

      const columns: ColumnDef<TemplateRow>[] = [
        {
          key: 'name',
          header: 'Template',
          render: (t) => (
            <div className="flex items-center gap-3 min-w-[220px]">
              {t.thumbnailUrl ? (
                <img
                  src={t.thumbnailUrl}
                  alt={t.name}
                  className="w-12 h-9 object-cover rounded border border-[var(--border)] bg-[var(--bg-raised)] shrink-0"
                />
              ) : (
                <div className="w-12 h-9 rounded border border-[var(--border)] bg-[var(--bg-raised)] flex items-center justify-center shrink-0">
                  <LayoutTemplate className="w-4 h-4 text-[var(--ink-subtle)]" />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-semibold text-[var(--ink)] truncate">{t.name}</div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate max-w-[260px]">
                  {t.description || t.slug}
                </div>
              </div>
            </div>
          ),
        },
        {
          key: 'category',
          header: 'Category',
          render: (t) => (
            <span className="capitalize text-[var(--ink-muted)]">{t.category}</span>
          ),
        },
        {
          key: 'templateType',
          header: 'Compatibility',
          render: (t) => (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--ink)]">
              {t.templateType === 'BOTH'
                ? 'Personal & Business'
                : t.templateType === 'BUSINESS'
                  ? 'Business'
                  : 'Personal'}
            </span>
          ),
        },
        {
          key: 'version',
          header: 'Version',
          render: (t) => (
            <div className="text-[11px]">
              <div className="font-mono font-semibold text-[var(--ink)]">v{t.currentVersion || 1}</div>
              {t.usageCount !== undefined && (
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {t.usageCount} profile{t.usageCount === 1 ? '' : 's'}
                </div>
              )}
            </div>
          ),
        },
        {
          key: 'status',
          header: 'Status',
          render: (t) => (
            <StatusBadge
              status={t.status === 'PUBLISHED' && t.isActive ? 'active' : 'inactive'}
              label={
                t.status === 'DRAFT'
                  ? 'Draft'
                  : t.status === 'PUBLISHED' && t.isActive
                    ? 'Published'
                    : 'Inactive'
              }
            />
          ),
        },
        {
          key: 'updatedAt',
          header: 'Updated',
          render: (t) => (
            <div className="text-[11px] text-[var(--ink-muted)]">
              <div>{new Date(t.updatedAt || t.createdAt).toLocaleDateString('en-IN')}</div>
              <div className="text-[10px]">
                Created {new Date(t.createdAt).toLocaleDateString('en-IN')}
              </div>
            </div>
          ),
        },
      ];

      return (
        <div className="w-full px-4 md:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
          <AdminPageHeader
            title="Profile Templates"
            subtitle="Upload HTML + CSS templates, preview with live profile data, manage versions, and control Studio availability"
            action={
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={isFetching && !isLoading}
                  loadingText="Refreshing..."
                  onClick={() => refetch()}
                  className="min-h-[40px] md:min-h-[36px]"
                >
                  {!(isFetching && !isLoading) && <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
                  Refresh
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    setEditTargetId(null);
                    setStudioOpen(true);
                  }}
                  className="min-h-[40px] md:min-h-[36px]"
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Create New Template
                </Button>
              </div>
            }
          />

          {/* Dashboard Stats */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <StatCard label="Total Templates" value={stats.total} />
              <StatCard label="Active / Published" value={stats.active} accent="emerald" />
              <StatCard label="Inactive" value={stats.inactive} />
              <StatCard label="Drafts" value={stats.draft} accent="amber" />
              <StatCard label="Personal" value={stats.personal} />
              <StatCard label="Business" value={stats.business} />
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-[12px] bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
              <button type="button" onClick={() => setSuccessMsg(null)} className="font-semibold">
                Dismiss
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
                Dismiss
              </button>
            </div>
          )}

          {isError && (
            <div className="p-4 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]">
              {(error as Error)?.message || 'Failed to load templates.'}
            </div>
          )}

          <DataTable
            columns={columns}
            data={data?.items ?? []}
            loading={isLoading}
            keyExtractor={(t) => t.id}
            searchValue={q}
            onSearchChange={(val) => {
              setQ(val);
              setPage(1);
            }}
            searchPlaceholder="Search template name, slug, or description..."
            filters={[
              {
                key: 'category',
                label: 'Category',
                value: category,
                onChange: (v) => {
                  setCategory(v);
                  setPage(1);
                },
                options: [
                  { label: 'All Categories', value: 'ALL' },
                  { label: 'Luxury', value: 'luxury' },
                  { label: 'Minimal', value: 'minimal' },
                  { label: 'Corporate', value: 'corporate' },
                  { label: 'Creative', value: 'creative' },
                  { label: 'Business', value: 'business' },
                ],
              },
              {
                key: 'accountType',
                label: 'Account Type',
                value: accountTypeFilter,
                onChange: (v) => {
                  setAccountTypeFilter(v);
                  setPage(1);
                },
                options: [
                  { label: 'All Accounts', value: 'ALL' },
                  { label: 'Personal', value: 'PERSONAL' },
                  { label: 'Business', value: 'BUSINESS' },
                ],
              },
              {
                key: 'status',
                label: 'Status',
                value: statusFilter,
                onChange: (v) => {
                  setStatusFilter(v);
                  setPage(1);
                },
                options: [
                  { label: 'All Statuses', value: 'ALL' },
                  { label: 'Published', value: 'PUBLISHED' },
                  { label: 'Inactive', value: 'INACTIVE' },
                  { label: 'Draft', value: 'DRAFT' },
                ],
              },
            ]}
            page={page}
            pageSize={data?.pageSize ?? 20}
            total={data?.total ?? 0}
            onPageChange={setPage}
            emptyIcon={<LayoutTemplate className="w-7 h-7" />}
            emptyTitle="No profile templates found"
            emptyDescription="Upload an HTML & CSS template to get started."
            rowActions={(t) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPreviewTemplateId(t.id)}
                  title="Preview Template"
                >
                  <Eye className="w-3.5 h-3.5 mr-1" />
                  Preview
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleOpenEdit(t)}
                  title="Edit Template"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1" />
                  Edit
                </Button>
                {t.templateSource !== 'builtin' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={duplicateMutation.isPending}
                    onClick={() => duplicateMutation.mutate(t.id)}
                    title="Duplicate Template"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                )}
                {t.status === 'DRAFT' ? (
                  <Button
                    variant="accent"
                    size="sm"
                    disabled={publishMutation.isPending}
                    onClick={() => publishMutation.mutate({ id: t.id })}
                  >
                    Publish
                  </Button>
                ) : (
                  <Button
                    variant={t.isActive ? 'secondary' : 'accent'}
                    size="sm"
                    disabled={toggleMutation.isPending}
                    onClick={() => toggleMutation.mutate({ id: t.id, isActive: !t.isActive })}
                  >
                    {t.isActive ? 'Disable' : 'Enable'}
                  </Button>
                )}
                {t.templateSource !== 'builtin' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setDeleteTarget(t)}
                    title="Delete Template"
                    className="text-[var(--danger-text)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            )}
          />

          {/* Create / Edit HTML+CSS Template Modal */}
            <TemplateStudioModal
        open={studioOpen}
            editingTemplate={editTargetId ? (editDetail || null) : null}
            isLoadingTemplate={Boolean(editTargetId) && editLoading}
            onClose={() => {
              setStudioOpen(false);
              setEditTargetId(null);
            }}
            onSaved={(msg) => {
              setSuccessMsg(msg);
              setErrorMsg(null);
              invalidateAll();
            }}
          />

          {/* Isolated Preview & Version History Modal */}
          <AdminTemplatePreviewModal
            open={Boolean(previewTemplateId)}
            template={previewDetail || null}
            isLoading={previewLoading}
            onClose={() => setPreviewTemplateId(null)}
            onPublishVersion={(id, versionNumber) => publishMutation.mutate({ id, versionNumber })}
            isPublishing={publishMutation.isPending}
          />

          {/* Delete Confirmation Modal */}
          <Modal
            open={Boolean(deleteTarget)}
            onClose={() => setDeleteTarget(null)}
            size="sm"
            title="Delete Template"
            subtitle={deleteTarget?.name}
            footer={
              <div className="w-full flex justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleteMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
                  className="bg-[var(--danger)] text-white border-transparent"
                >
                  {deleteMutation.isPending ? 'Deleting...' : 'Delete Template'}
                </Button>
              </div>
            }
          >
            <div className="text-xs text-[var(--ink-muted)] space-y-2">
              <p>
                Are you sure you want to delete <strong className="text-[var(--ink)]">{deleteTarget?.name}</strong>?
              </p>
              {(deleteTarget?.usageCount || 0) > 0 && (
                <p className="text-[var(--danger-text)]">
                  Warning: {deleteTarget?.usageCount} active profile(s) currently use this template.
                  Deletion will be blocked to protect existing profiles—disable the template instead.
                </p>
              )}
            </div>
          </Modal>
        </div>
      );
    }

function StatCard({
      label,
      value,
      accent,
    }: {
      label: string;
      value: number;
      accent?: 'emerald' | 'amber';
    }) {
    return(
    <div className = "p-3.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)]" >
      <div className="text-[11px] text-[var(--ink-muted)]">{label}</div>
      <div
        className={`text-lg font-bold tabular-nums mt-0.5 ${accent === 'emerald'
          ? 'text-emerald-500'
          : accent === 'amber'
            ? 'text-amber-500'
            : 'text-[var(--ink)]'
          }`}
      >
        {value}
      </div>
    </div >
  );
}
