import React from 'react';
import { cn } from '@/lib/utils';

export interface AdminPageHeaderProps {
  title: React.ReactNode;
  subtitle: string;
  eyebrow?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Unified Stitch editorial page header:
 * optional eyebrow, title (supports italic serif accent), subtitle, and pill actions.
 */
export function AdminPageHeader({ title, subtitle, eyebrow, action, className }: AdminPageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2',
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--ink-subtle)] mb-1">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[28px] font-semibold text-[var(--ink)] tracking-[-0.025em] leading-tight">
          {title}
        </h1>
        <p className="text-[13px] text-[var(--ink-muted)] mt-1">{subtitle}</p>
      </div>
      {action && <div className="shrink-0 flex items-center gap-2.5">{action}</div>}
    </div>
  );
}
