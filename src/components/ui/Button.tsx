import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'accent';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center rounded-lg font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bv-focus)] disabled:cursor-not-allowed disabled:opacity-50 select-none';

  const variantStyles = {
    primary: 'bg-[var(--bv-selection)] text-[var(--bv-selection-text)] enabled:hover:bg-[var(--bv-hover)]',
    accent: 'bg-[var(--bv-action)] text-[var(--bv-action-text)] enabled:hover:bg-[var(--bv-action-hover)]',
    secondary: 'bg-[var(--bv-card-subtle)] text-[var(--bv-text)] enabled:hover:bg-[var(--bv-hover)]',
    outline: 'border border-[var(--bv-field-border)] text-[var(--bv-text)] enabled:hover:bg-[var(--bv-hover)]',
    ghost: 'text-[var(--bv-text-muted)] enabled:hover:bg-[var(--bv-hover)] enabled:hover:text-[var(--bv-text)]',
    danger: 'bg-[var(--bv-danger-surface)] text-[var(--bv-danger)] enabled:hover:underline',
  };

  const sizeStyles = {
    sm: 'min-h-9 gap-1.5 px-3 py-1.5 text-xs',
    md: 'min-h-11 gap-2 px-3.5 py-2 text-sm',
    lg: 'min-h-12 gap-2.5 px-5 py-2.5 text-base',
  };

  return (
    <button
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <svg aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
