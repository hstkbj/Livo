import React from 'react';
import { cn } from '../../lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
}

const STYLES = {
  default: { chip: 'bg-slate-100 text-slate-800 border-slate-200', dot: 'bg-slate-400' },
  success: { chip: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-600' },
  warning: { chip: 'bg-amber-50 text-amber-900 border-amber-300', dot: 'bg-amber-500' },
  danger: { chip: 'bg-rose-50 text-rose-800 border-rose-200', dot: 'bg-rose-600' },
  info: { chip: 'bg-blue-50 text-blue-800 border-blue-200', dot: 'bg-blue-500' },
  outline: { chip: 'bg-transparent text-slate-700 border-slate-300', dot: 'bg-slate-400' },
};

export const Badge: React.FC<BadgeProps> = ({ className, variant = 'default', children, ...props }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap',
      STYLES[variant].chip,
      className
    )}
    {...props}
  >
    <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', STYLES[variant].dot)} aria-hidden="true" />
    {children}
  </span>
);
