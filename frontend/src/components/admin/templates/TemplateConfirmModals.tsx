import React from 'react';
import { EyeOff, Trash2, Ban, AlertCircle } from 'lucide-react';
import { Modal } from '../../ui/modal';
import { Button } from '../../ui/button';
import type { TemplateRow } from './templateTypes';

export interface DisableTemplateModalProps {
  target: TemplateRow | null;
  isSubmitting: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (target: TemplateRow) => void;
}

export function DisableTemplateModal({
  target,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: DisableTemplateModalProps) {
  if (!target) return null;
  const isEnabling = !target.isActive || target.status === 'INACTIVE';
  const count = target.usageCount ?? 0;

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={isEnabling ? 'Enable Template?' : 'Disable Template?'}
      size="sm"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={isSubmitting}
            onClick={() => onConfirm(target)}
          >
            {isEnabling ? 'Enable Template' : 'Disable Template'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#f3f4f5] flex items-center justify-center shrink-0 text-[#191c1d]">
            <EyeOff className="w-4 h-4" />
          </div>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isEnabling ? (
              <>
                Re-enabling <span className="font-semibold text-zinc-900">{target.name}</span>{' '}
                will make it selectable again in Profile Studio.
              </>
            ) : count > 0 ? (
              <>
                <span className="font-semibold text-zinc-900">{count}</span> active profile
                {count === 1 ? '' : 's'} currently use{' '}
                <span className="font-semibold text-zinc-900">{target.name}</span>. Disabling it
                will prevent new users from selecting it while keeping existing profiles working.
              </>
            ) : (
              <>
                Disabling <span className="font-semibold text-zinc-900">{target.name}</span> will
                hide it from Profile Studio until re-enabled.
              </>
            )}
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}

export interface DeleteTemplateModalProps {
  target: TemplateRow | null;
  isSubmitting: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (target: TemplateRow) => void;
}

export function DeleteTemplateModal({
  target,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: DeleteTemplateModalProps) {
  if (!target) return null;
  const usageCount = target.usageCount ?? 0;
  const isBuiltin = target.templateSource === 'builtin';
  const blocked = usageCount > 0 || isBuiltin;

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title="Delete Template?"
      size="sm"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Close
          </Button>
          <Button
            variant="destructive"
            size="sm"
            loading={isSubmitting}
            disabled={blocked || isSubmitting}
            onClick={() => onConfirm(target)}
          >
            Delete
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#ffdad6] flex items-center justify-center shrink-0 text-[#ba1a1a]">
            <Trash2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            {isBuiltin ? (
              <div className="rounded-xl bg-[#ffdad6]/55 p-3.5 text-xs text-[#93000a] flex items-start gap-2">
                <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Built-in system templates cannot be deleted. Disable it instead to remove it from
                  selection.
                </span>
              </div>
            ) : usageCount > 0 ? (
              <div className="rounded-xl bg-[#ffdad6]/55 p-3.5 text-xs text-[#93000a] flex items-start gap-2">
                <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Cannot delete: <strong>{usageCount}</strong> profile
                  {usageCount === 1 ? ' is' : 's are'} currently using this template. Reassign or
                  disable first.
                </span>
              </div>
            ) : (
              <p className="text-sm text-zinc-600 leading-relaxed">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-zinc-900">{target.name}</span>? This archives
                the template and removes it from active template lists.
              </p>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
