import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function InlineLoader({
  label = 'Loading...',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2 text-xs text-[var(--ink-muted)]', className)}
    >
      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[var(--accent-text)]" />
      <span>{label}</span>
    </span>
  );
}

export function ModalContentSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4 py-2 animate-pulse" aria-busy="true" aria-label="Loading modal content">
      <div className="h-14 rounded-[12px] bg-[var(--bg-raised)] border border-[var(--border)]" />
      <div className="space-y-2.5">
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={i}
            className="h-10 rounded-[10px] bg-[var(--bg-raised)] border border-[var(--border)]"
          />
        ))}
      </div>
    </div>
  );
}

export function PageLoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="min-h-[240px] w-full flex items-center justify-center p-8">
      <InlineLoader label={label} />
    </div>
  );
}
