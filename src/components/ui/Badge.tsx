import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  size?: 'sm' | 'md';
  className?: string;
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  dot = false,
}) => {
  const variantStyles = {
    default: 'bg-[var(--bv-selection)] text-[var(--bv-selection-text)]',
    success: 'bg-[var(--bv-success-surface)] text-[var(--bv-success)]',
    warning: 'bg-[var(--bv-warning-surface)] text-[var(--bv-warning)]',
    danger: 'bg-[var(--bv-danger-surface)] text-[var(--bv-danger)]',
    info: 'bg-[var(--bv-info-surface)] text-[var(--bv-info)]',
    neutral: 'bg-[var(--bv-card-subtle)] text-[var(--bv-text-muted)]',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-1 font-medium',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  );
};
