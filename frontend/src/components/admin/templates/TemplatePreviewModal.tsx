import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Smartphone,
  Monitor,
  Pencil,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { Modal } from '../../ui/modal';
import { Button } from '../../ui/button';
import { StatusBadge } from '../../ui/status-badge';
import { ModalContentSkeleton } from '../../ui/loading';
import { ApiClient } from '../../../services/api';
import { buildIsolatedPreviewSrcDoc } from '../../../lib/custom-template-renderer';
import type {
  AdminTemplateDetail,
  TemplatePreviewContextResponse,
} from './templateTypes';

interface TemplatePreviewModalProps {
  templateId: string | null;
  onClose: () => void;
  onEdit: (id: string) => void;
}

export function TemplatePreviewModal({
  templateId,
  onClose,
  onEdit,
}: TemplatePreviewModalProps) {
  const [viewport, setViewport] = useState<'mobile' | 'desktop'>('mobile');

  const {
    data: template,
    isLoading,
    isError,
  } = useQuery<AdminTemplateDetail>({
    queryKey: ['admin', 'template-detail', templateId],
    queryFn: () => ApiClient.get<AdminTemplateDetail>(`/api/v1/admin/templates/${templateId}`),
    enabled: Boolean(templateId),
  });

  const { data: previewCtx } = useQuery<TemplatePreviewContextResponse>({
    queryKey: ['admin', 'template-preview-context'],
    queryFn: () =>
      ApiClient.get<TemplatePreviewContextResponse>('/api/v1/admin/templates/preview-context'),
    enabled: Boolean(templateId),
    staleTime: 60_000,
  });

  if (!templateId) return null;

  const isPublished = template?.status === 'PUBLISHED' && template?.isActive;
  const sampleProfile =
    template?.templateType === 'BUSINESS' ? previewCtx?.business : previewCtx?.personal;

  const srcDoc =
    template?.compiledPackage && sampleProfile
      ? buildIsolatedPreviewSrcDoc(template.compiledPackage, sampleProfile)
      : null;

  const colors = {
    primary: template?.defaultColors?.primary || '#D4AF37',
    background: template?.defaultColors?.background || '#0A0A0C',
    surface: template?.defaultColors?.surface || '#121216',
    text: template?.defaultColors?.text || '#F4F4F6',
  };

  return (
    <Modal
      open={Boolean(templateId)}
      onClose={onClose}
      title={template?.name || 'Template Preview'}
      subtitle={template?.description}
      size="xl"
      headerBadge={
        template ? (
          <div className="flex items-center gap-2">
            <StatusBadge
              status={
                isPublished
                  ? 'published'
                  : template.status === 'DRAFT'
                    ? 'draft'
                    : 'inactive'
              }
              label={
                isPublished ? 'Published' : template.status === 'DRAFT' ? 'Draft' : 'Inactive'
              }
            />
            <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[11px] font-medium capitalize">
              {template.category}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[11px] font-mono">
              v{template.publishedVersion || template.currentVersion}
            </span>
          </div>
        ) : undefined
      }
      footer={
        <div className="flex items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-2 text-xs text-zinc-600">
            {isPublished ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="font-medium text-emerald-700">Published &amp; Live</span>
              </>
            ) : (
              <span>
                {template?.status === 'DRAFT'
                  ? 'Draft preview (not visible to users)'
                  : 'Inactive (hidden from Profile Studio)'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {template && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(template.id);
                }}
              >
                <Pencil className="w-3.5 h-3.5 mr-1.5" />
                Edit Template
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Viewport Switcher */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-zinc-500 px-2.5 py-1 rounded-md bg-zinc-100">
            {template
              ? template.templateType === 'BOTH'
                ? 'Personal & Business'
                : template.templateType === 'BUSINESS'
                  ? 'Business'
                  : 'Personal'
              : 'Loading…'}
          </span>

          <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewport === 'mobile'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Mobile
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewport === 'desktop'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Desktop
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="rounded-xl bg-zinc-100 p-5 flex items-center justify-center min-h-[420px]">
          {isLoading ? (
            <div className="w-full max-w-md">
              <ModalContentSkeleton />
            </div>
          ) : isError || !template ? (
            <div className="text-center space-y-2">
              <AlertCircle className="w-6 h-6 text-red-500 mx-auto" />
              <p className="text-sm font-medium text-zinc-800">Unable to load template preview</p>
            </div>
          ) : srcDoc ? (
            <div
              className={`bg-zinc-950 rounded-[28px] border-[6px] border-zinc-800 shadow-xl overflow-hidden transition-all ${
                viewport === 'mobile' ? 'w-[360px] h-[540px]' : 'w-full max-w-3xl h-[540px]'
              }`}
            >
              <iframe
                title={`Preview of ${template.name}`}
                srcDoc={srcDoc}
                sandbox=""
                className="w-full h-full border-0 bg-white"
              />
            </div>
          ) : (
            <div
              className={`rounded-[28px] border-[6px] border-zinc-800 shadow-xl overflow-hidden transition-all flex flex-col justify-between p-6 ${
                viewport === 'mobile' ? 'w-[360px] min-h-[500px]' : 'w-full max-w-2xl min-h-[440px]'
              }`}
              style={{ backgroundColor: colors.background, color: colors.text }}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between text-[11px] opacity-70 uppercase tracking-widest">
                  <span>{template.category}</span>
                  <span>{template.templateType}</span>
                </div>
                <div className="space-y-2 pt-2">
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold"
                    style={{
                      backgroundColor: colors.surface,
                      border: `1px solid ${colors.primary}40`,
                      color: colors.primary,
                    }}
                  >
                    {(sampleProfile?.displayName || template.name).slice(0, 2).toUpperCase()}
                  </div>
                  <h4 className="text-2xl font-bold tracking-tight pt-2">
                    {sampleProfile?.displayName || template.name}
                  </h4>
                  <p className="text-sm opacity-75">
                    {sampleProfile?.headline || template.description}
                  </p>
                  {sampleProfile?.bio && (
                    <p className="text-xs opacity-65 leading-relaxed pt-1">{sampleProfile.bio}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <span
                    className="px-4 py-2 rounded-full text-xs font-semibold"
                    style={{ backgroundColor: colors.primary, color: colors.background }}
                  >
                    Save Contact
                  </span>
                  <span
                    className="px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1"
                    style={{ backgroundColor: colors.surface, color: colors.text }}
                  >
                    Connect <ExternalLink className="w-3 h-3" />
                  </span>
                </div>

                {Array.isArray(template.tags) && template.tags.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    {template.tags.slice(0, 4).map((feat) => (
                      <div
                        key={feat}
                        className="rounded-xl px-3 py-2 text-[11px] opacity-85"
                        style={{ backgroundColor: colors.surface }}
                      >
                        {feat}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-6 text-[11px] opacity-50 flex items-center justify-between">
                <span>Built-in System Renderer</span>
                <span>{template.slug}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
