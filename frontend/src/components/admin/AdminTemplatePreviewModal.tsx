import React, { useMemo, useState } from 'react';
import { Monitor, Smartphone, CheckCircle2, History } from 'lucide-react';
import { Modal } from '../ui/modal';
import { Button } from '../ui/button';
import { StatusBadge } from '../ui/status-badge';
import { ProfileRenderer } from '../templates/ProfileRenderer';
import {
  buildIsolatedPreviewSrcDoc,
  SAMPLE_BUSINESS_PROFILE,
  SAMPLE_PERSONAL_PROFILE,
} from '../../lib/custom-template-renderer';
import type { AdminTemplateDetail } from './TemplateStudioModal';

interface AdminTemplatePreviewModalProps {
  open: boolean;
  template: AdminTemplateDetail | null;
  isLoading?: boolean;
  onClose: () => void;
  onPublishVersion?: (templateId: string, versionNumber?: number) => void;
  isPublishing?: boolean;
}

export function AdminTemplatePreviewModal({
  open,
  template,
  isLoading,
  onClose,
  onPublishVersion,
  isPublishing,
}: AdminTemplatePreviewModalProps) {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [sampleType, setSampleType] = useState<'personal' | 'business'>('personal');

  const supportsBusiness =
    template?.templateType === 'BUSINESS' ||
    template?.templateType === 'BOTH' ||
    template?.supportedProfileTypes?.includes('business');
  const supportsPersonal =
    template?.templateType === 'PERSONAL' ||
    template?.templateType === 'BOTH' ||
    template?.supportedProfileTypes?.includes('personal');

  const effectiveSampleType =
    sampleType === 'business' && supportsBusiness
      ? 'business'
      : supportsPersonal
        ? 'personal'
        : 'business';

  const activeSample =
    effectiveSampleType === 'business' ? SAMPLE_BUSINESS_PROFILE : SAMPLE_PERSONAL_PROFILE;

  const srcDoc = useMemo(() => {
    if (!template?.compiledPackage) return '';
    return buildIsolatedPreviewSrcDoc(template.compiledPackage, activeSample);
  }, [template?.compiledPackage, activeSample]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="sm:max-w-[980px]"
      title={template ? `Preview: ${template.name}` : 'Template Preview'}
      subtitle={template ? `${template.category} · v${template.currentVersion || 1}` : undefined}
      headerBadge={
        template ? (
          <StatusBadge
            status={template.status === 'PUBLISHED' && template.isActive ? 'active' : 'inactive'}
            label={template.status}
          />
        ) : undefined
      }
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <div className="text-[11px] text-[var(--ink-muted)]">
            {template?.publishedVersion
              ? `Published version: v${template.publishedVersion}`
              : 'Not yet published'}
          </div>
          <div className="flex items-center gap-2">
            {template &&
              template.templateSource === 'custom_html' &&
              template.status !== 'PUBLISHED' &&
              onPublishVersion && (
                <Button
                  variant="accent"
                  size="sm"
                  disabled={isPublishing}
                  onClick={() => onPublishVersion(template.id, template.currentVersion)}
                >
                  {isPublishing ? 'Publishing...' : 'Publish Template'}
                </Button>
              )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {isLoading || !template ? (
        <div className="py-12 text-center text-xs text-[var(--ink-muted)]">
          Loading template preview...
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[10px] bg-[var(--bg-raised)] border border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-2">
              {supportsPersonal && supportsBusiness && (
                <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--bg-surface)]">
                  <button
                    type="button"
                    onClick={() => setSampleType('personal')}
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${effectiveSampleType === 'personal'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-muted)]'
                      }`}
                  >
                    Personal Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setSampleType('business')}
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${effectiveSampleType === 'business'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-muted)]'
                      }`}
                  >
                    Business Sample
                  </button>
                </div>
              )}
              <span className="text-[11px] text-[var(--ink-muted)]">
                Compatible: <strong>{template.templateType}</strong>
              </span>
            </div>

            <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => setDevice('mobile')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${device === 'mobile'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-muted)]'
                  }`}
              >
                <Smartphone className="w-3 h-3" />
                Mobile
              </button>
              <button
                type="button"
                onClick={() => setDevice('desktop')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${device === 'desktop'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-muted)]'
                  }`}
              >
                <Monitor className="w-3 h-3" />
                Desktop
              </button>
            </div>
          </div>

            {/* Isolated Preview Viewport (Desktop keeps mobile-sized 390px canvas centered) */}
            <div
              data-testid="admin-preview-workspace"
              className={`w-full min-h-[580px] flex items-center justify-center rounded-[12px] bg-[#060608] border border-[var(--border)] overflow-x-auto ${device === 'desktop' ? 'p-6' : 'p-4'
                }`}
            >
              {template.compiledPackage ? (
                <iframe
                  title={`Preview ${template.name}`}
                  sandbox="allow-same-origin"
                  srcDoc={srcDoc}
                className={`bg-white rounded-[16px] border border-[var(--border-strong)] shadow-2xl shrink-0 ${device === 'mobile' ? 'w-[375px] h-[540px]' : 'w-[390px] h-[540px]'
                    }`}
                />
              ) : (
                <div
                className={`rounded-[16px] overflow-y-auto border border-[var(--border-strong)] bg-[#0A0A0C] shadow-2xl shrink-0 ${device === 'mobile' ? 'w-[375px] h-[540px]' : 'w-[390px] h-[540px]'
                    }`}
                >
                  <ProfileRenderer
                    profile={{
                      id: activeSample.id || 'sample',
                      slug: activeSample.slug || 'sample',
                      displayName: activeSample.displayName || 'Sample',
                      headline: activeSample.headline,
                      bio: activeSample.bio,
                      avatarUrl: activeSample.avatarUrl,
                      phone: activeSample.phone || undefined,
                      whatsapp: activeSample.whatsapp || undefined,
                      email: activeSample.email || undefined,
                      website: activeSample.website || undefined,
                      location: activeSample.location || undefined,
                      profileType: effectiveSampleType,
                      templateId: template.id,
                      socialLinks: activeSample.socialLinks || [],
                      businesses: (activeSample.businesses || []).map((b, idx) => ({
                        id: `b-${idx}`,
                        companyName: b.companyName || 'Company',
                        roleTitle: b.roleTitle,
                        description: b.description,
                        websiteUrl: b.websiteUrl,
                        address: b.address,
                      })),
                      catalogue: (activeSample.catalogueItems || []).map((c, idx) => ({
                        id: `c-${idx}`,
                        title: c.title,
                        itemType: (c.itemType as 'product' | 'service') || 'product',
                        description: c.description,
                        price: c.price,
                        currency: c.currency,
                        actionUrl: c.actionUrl,
                      })),
                      isEmbedded: true,
                      customFields: { skipIntro: true },
                    }}
                  />
                </div>
              )}
            </div>

            {/* Version History */}
            {template.versions && template.versions.length > 0 && (
              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                  <History className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>Version History</span>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {template.versions.map((v) => (
                    <div key={v.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold text-[var(--ink)]">
                          v{v.versionNumber}
                        </span>{' '}
                        <span className="text-[var(--ink-muted)]">
                          · {v.status}
                          {v.changeNotes ? ` — ${v.changeNotes}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {v.status === 'PUBLISHED' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500">
                            <CheckCircle2 className="w-3 h-3" />
                            Live
                          </span>
                        ) : (
                          onPublishVersion && (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isPublishing}
                              onClick={() => onPublishVersion(template.id, v.versionNumber)}
                            >
                              Publish v{v.versionNumber}
                            </Button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
      )}
        </Modal>
      );
}
