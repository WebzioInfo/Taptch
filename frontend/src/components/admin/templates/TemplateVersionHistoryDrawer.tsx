import React, { useState } from 'react';
import { History, X, Eye, RotateCcw, CheckCircle2, FileText, AlertCircle } from 'lucide-react';
import { Button } from '../../ui/button';
import { StatusBadge } from '../../ui/status-badge';
import type { TemplateVersionItem } from './templateTypes';

interface TemplateVersionHistoryDrawerProps {
  open: boolean;
  templateName: string;
  publishedVersion?: number | null;
  currentVersion?: number;
  versions: TemplateVersionItem[];
  isRollingBack: boolean;
  rollbackError?: string | null;
  onClose: () => void;
  onPreviewVersion: (version: TemplateVersionItem) => void;
  onRollbackVersion: (versionNumber: number) => Promise<void> | void;
}

function formatVersionDate(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TemplateVersionHistoryDrawer({
  open,
  templateName,
  publishedVersion,
  currentVersion,
  versions,
  isRollingBack,
  rollbackError,
  onClose,
  onPreviewVersion,
  onRollbackVersion,
}: TemplateVersionHistoryDrawerProps) {
  const [confirmTarget, setConfirmTarget] = useState<TemplateVersionItem | null>(null);

  if (!open) return null;

  const latestVersion = currentVersion || (versions[0]?.versionNumber ?? 1);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col"
        role="dialog"
        aria-label="Version History"
      >
        <div className="px-5 py-4 border-b border-zinc-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-zinc-900 font-semibold text-sm">
              <History className="w-4 h-4 text-zinc-500" />
              <span className="truncate">Version History</span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5 truncate">{templateName}</p>
            <div className="flex items-center gap-2 mt-2 text-[11px] font-medium text-zinc-600">
              <span>
                {publishedVersion ? `Published: v${publishedVersion}` : 'Not yet published'}
              </span>
              <span className="text-zinc-300">·</span>
              <span>Latest: v{latestVersion}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
            aria-label="Close version history"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmTarget && (
          <div className="mx-5 mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
            <p className="text-xs font-medium text-amber-950 leading-relaxed">
              Rollback creates <strong>v{latestVersion + 1}</strong> from{' '}
              <strong>v{confirmTarget.versionNumber}</strong> without deleting existing history.
              Continue?
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmTarget(null)}
                disabled={isRollingBack}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={isRollingBack}
                onClick={async () => {
                  await onRollbackVersion(confirmTarget.versionNumber);
                  setConfirmTarget(null);
                }}
              >
                Confirm Rollback
              </Button>
            </div>
          </div>
        )}

        {rollbackError && (
          <div className="mx-5 mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{rollbackError}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {versions.length === 0 ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-400 mb-3">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-zinc-900">No version history yet</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-[260px]">
                No version history yet. Saving a draft will create v1.
              </p>
            </div>
          ) : (
            <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-zinc-200">
              {versions.map((ver) => {
                const isPublished =
                  ver.versionNumber === publishedVersion && ver.status === 'PUBLISHED';
                return (
                  <div
                    key={ver.id}
                    className="relative rounded-xl border border-zinc-200 bg-white p-3.5 shadow-xs hover:border-zinc-300 transition-colors"
                  >
                    <span
                      className={`absolute -left-[18px] top-4 w-2.5 h-2.5 rounded-full border-2 border-white ${
                        isPublished ? 'bg-emerald-500' : 'bg-zinc-400'
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-zinc-900 tabular-nums">
                          v{ver.versionNumber}
                        </span>
                        <StatusBadge
                          status={
                            ver.status === 'PUBLISHED'
                              ? 'published'
                              : ver.status === 'DRAFT'
                                ? 'draft'
                                : 'inactive'
                          }
                          label={
                            ver.status === 'PUBLISHED'
                              ? 'Published'
                              : ver.status === 'DRAFT'
                                ? 'Draft'
                                : 'Archived'
                          }
                        />
                        {isPublished && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" /> Live
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        {formatVersionDate(ver.publishedAt || ver.createdAt)}
                      </span>
                    </div>

                    {ver.changeNotes && (
                      <p className="text-xs text-zinc-600 mt-2 leading-relaxed">
                        {ver.changeNotes}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-zinc-100">
                      <span className="text-[11px] text-zinc-400 truncate">
                        {ver.createdBy ? `Author: ${ver.createdBy.slice(0, 12)}` : 'System'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onPreviewVersion(ver)}
                          className="h-7 px-2 text-xs"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          Preview
                        </Button>
                        {!isPublished && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmTarget(ver)}
                            disabled={isRollingBack}
                            className="h-7 px-2.5 text-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5 mr-1" />
                            Rollback
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
