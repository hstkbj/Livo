import React from 'react';
import { cn } from '../../lib/utils';

interface LogoMarkProps {
  className?: string;
  /** "dark" : pastille vert nuit (fond clair). "light" : pastille jaune (fond sombre). */
  tone?: 'dark' | 'light';
}

/** Un « L » dessiné comme un itinéraire : un départ (anneau) et une destination (point). */
export const LogoMark: React.FC<LogoMarkProps> = ({ className, tone = 'dark' }) => {
  const bg = tone === 'dark' ? '#10231E' : '#FFC21A';
  const fg = tone === 'dark' ? '#FFC21A' : '#10231E';
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill={bg} />
      <path
        d="M21 15v24.5a6.5 6.5 0 0 0 6.5 6.5H39"
        fill="none"
        stroke={fg}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21" cy="15" r="4.2" fill={bg} stroke={fg} strokeWidth="3" />
      <circle cx="46.5" cy="46" r="7.5" fill={fg} />
      <circle cx="46.5" cy="46" r="2.6" fill={bg} />
    </svg>
  );
};

interface LogoProps {
  className?: string;
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: { mark: 'w-7 h-7', word: 'text-xl' },
  md: { mark: 'w-9 h-9', word: 'text-2xl' },
  lg: { mark: 'w-12 h-12', word: 'text-4xl' },
};

export const Logo: React.FC<LogoProps> = ({ className, tone = 'dark', size = 'md' }) => (
  <span className={cn('inline-flex items-center gap-2.5', className)}>
    <LogoMark tone={tone} className={SIZES[size].mark} />
    <span
      className={cn(
        'font-display font-bold tracking-tight leading-none -translate-y-px',
        SIZES[size].word,
        tone === 'dark' ? 'text-ink' : 'text-paper'
      )}
    >
      livo
    </span>
    <span className="sr-only">Livo</span>
  </span>
);
