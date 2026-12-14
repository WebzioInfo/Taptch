import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Smartphone,
  Monitor,
  Pencil,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Modal } from '../../ui/modal';
import { Button } from '../../ui/button';
import { StatusBadge } from '../../ui/status-badge';
import { ModalContentSkeleton } from '../../ui/loading';
import { ApiClient } from '../../../services/api';
import type { AdminTemplateDetail } from './templateTypes';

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
  const [profileType, setProfileType] = useState<'personal' | 'business'>('personal');

  const {
    data: template,
    isLoading,
    isError,
  } = useQuery<AdminTemplateDetail>({
    queryKey: ['admin', 'template-detail', templateId],
    queryFn: () => ApiClient.get<AdminTemplateDetail>(`/api/v1/admin/templates/${templateId}`),
    enabled: Boolean(templateId),
  });

  useEffect(() => {
    if (!template) return;
    setProfileType(template.templateType === 'BUSINESS' ? 'business' : 'personal');
  }, [template?.id, template?.templateType]);

  if (!templateId) return null;

  const isPublished = template?.status === 'PUBLISHED' && template?.isActive;
  const frameSrc = template
    ? `/admin/templates/preview-frame/${encodeURIComponent(template.id)}?profileType=${profileType}`
    : null;

  return (
    <Modal
      open={Boolean(templateId)}
      onClose={onClose}
      title={template?.name || 'Template Preview'}
      subtitle={template?.description}
      size="xl"
      className={viewport === 'desktop' ? 'sm:max-w-[1280px]' : undefined}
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
        {/* Viewport & Profile Type Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-zinc-500 px-2.5 py-1 rounded-md bg-zinc-100">
              {template
                ? template.templateType === 'BOTH'
                  ? 'Personal & Business'
                  : template.templateType === 'BUSINESS'
                    ? 'Business'
                    : 'Personal'
                : 'Loading…'}
            </span>

            {template?.templateType === 'BOTH' && (
              <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setProfileType('personal')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    profileType === 'personal'
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  Personal
                </button>
                <button
                  type="button"
                  onClick={() => setProfileType('business')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    profileType === 'business'
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  Business
                </button>
              </div>
            )}
          </div>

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

        {/* Preview Stage — renders the exact customer ProfileRenderer inside an isolated viewport */}
        <div className="rounded-xl bg-zinc-100 p-4 sm:p-5 flex items-center justify-center min-h-[520px]">
          {isLoading ? (
            <div className="w-full max-w-md">
              <ModalContentSkeleton />
            </div>
          ) : isError || !template || !frameSrc ? (
            <div className="text-center space-y-2">
              <AlertCircle className="w-6 h-6 text-red-500 mx-auto" />
              <p className="text-sm font-medium text-zinc-800">Unable to load template preview</p>
            </div>
          ) : (
            <div
              className={`bg-zinc-950 rounded-[28px] border-[6px] border-zinc-800 shadow-xl overflow-hidden transition-all ${
                viewport === 'mobile' ? 'w-[390px] h-[640px]' : 'w-full h-[640px]'
              }`}
            >
              <iframe
                key={`${template.id}-${profileType}-${viewport}`}
                title={`Preview of ${template.name}`}
                src={frameSrc}
                className="w-full h-full border-0 bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
