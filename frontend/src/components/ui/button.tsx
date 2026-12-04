'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none active:scale-[0.98] duration-150',
  {
    variants: {
      variant: {
        default:
        'bg-[#000000] text-white hover:bg-[#1c1b1c] active:bg-[#2e3132] font-medium shadow-none',
        accent:
        'bg-[#000000] text-white hover:bg-[#1c1b1c] active:bg-[#2e3132] font-medium shadow-none',
        secondary:
        'bg-white text-[#191c1d] border border-[#c7c6ca] hover:bg-[#f3f4f5] font-medium',
        outline:
        'bg-white text-[#191c1d] border border-[#c7c6ca] hover:bg-[#f3f4f5] font-medium',
        ghost:
        'text-[#191c1d] hover:bg-[#f3f4f5] hover:text-[#000000]',
        link:
        'text-[#000000] underline-offset-4 hover:underline p-0 h-auto font-medium',
        destructive:
        'bg-[#ba1a1a] text-white hover:opacity-90 font-medium shadow-none',
        // Backward compatibility mappings
        gold:
        'bg-[#000000] text-white hover:bg-[#1c1b1c] active:bg-[#2e3132] font-medium',
        primary:
        'bg-[#000000] text-white hover:bg-[#1c1b1c] active:bg-[#2e3132] font-medium',
      },
      size: {
        default: 'h-10 px-5 py-2 text-sm',
        sm: 'h-9 px-4 text-xs',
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
        {loading && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin shrink-0" aria-hidden="true" />}
        {loading && loadingText ? loadingText : children}
      </Comp >
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
