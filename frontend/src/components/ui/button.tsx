'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-sm)] text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none active:translate-y-[1px] active:scale-[0.98] duration-150',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-pressed)] font-semibold shadow-none',
        accent:
          'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-pressed)] font-semibold shadow-none',
        secondary:
          'bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] hover:bg-[var(--bg-raised)] font-medium',
        outline:
          'bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] hover:bg-[var(--bg-raised)] font-medium',
        ghost:
          'text-[var(--ink)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink)]',
        link:
          'text-[var(--accent-text)] underline-offset-4 hover:underline p-0 h-auto font-semibold',
        destructive:
          'bg-[var(--danger)] text-white hover:opacity-90 font-semibold shadow-none',
        // Backward compatibility mappings
        gold:
          'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-pressed)] font-semibold',
        primary:
          'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-pressed)] font-semibold',
      },
      size: {
        default: 'h-9 px-4 py-2 text-sm',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-11 px-6 text-base font-medium',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingText?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, loading = false, loadingText, disabled, children, ...props }, ref) => {
      const Comp = asChild ? Slot : 'button';
      if (asChild) {
        return (
          <Comp
            className={cn(buttonVariants({ variant, size, className }))}
            ref={ref}
            {...props}
          >
            {children}
          </Comp>
        );
      }
      return (
        <Comp
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          disabled={Boolean(disabled || loading)}
          aria-busy={loading || undefined}
          {...props}
        >
        { loading && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin shrink-0" aria-hidden="true" />}
    { loading && loadingText ? loadingText : children }
      </Comp >
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
