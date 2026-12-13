import React, { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary : action principale (jaune zem). dark : action forte sur fond clair. */
  variant?: 'primary' | 'dark' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, disabled, children, type = 'button', ...props }, ref) => {
    const variants = {
      primary: 'bg-zem text-ink hover:bg-zem-deep active:bg-zem-deep focus-visible:outline-ink',
      dark: 'bg-ink text-paper hover:bg-slate-800 active:bg-slate-950 focus-visible:outline-ink',
      secondary: 'bg-savane text-white hover:bg-emerald-700 active:bg-emerald-800 focus-visible:outline-savane',
      outline: 'border border-slate-300 bg-white text-ink hover:border-ink hover:bg-white active:bg-slate-50 focus-visible:outline-ink',
      ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 active:bg-slate-200 focus-visible:outline-ink',
      danger: 'bg-laterite text-white hover:bg-rose-700 active:bg-rose-800 focus-visible:outline-laterite',
    };

    const sizes = {
      sm: 'h-9 px-3 text-xs rounded-lg gap-1.5',
      md: 'h-11 px-4 text-sm rounded-lg gap-2',
      lg: 'h-12 px-6 text-base rounded-xl gap-2.5',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none whitespace-nowrap',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
