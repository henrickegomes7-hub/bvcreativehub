import React from 'react';

import { brandUrl, type BrandInk, type BrandShape } from '../constants/brand';

interface BrandLogoProps {
  variant?: BrandInk | 'auto';
  theme?: 'light' | 'dark';
  type?: BrandShape;
  size?: 'small' | 'medium' | 'large';
  width?: React.CSSProperties['width'];
  maxHeight?: React.CSSProperties['maxHeight'];
  className?: string;
  alt?: string;
  loading?: 'eager' | 'lazy';
  priority?: boolean;
}

const sizes = {
  full: { small: 80, medium: 'clamp(92px, 9vw, 124px)', large: 'clamp(152px, 38vmin, 256px)' },
  symbol: { small: 36, medium: 56, large: 88 },
};

export function BrandLogo({ variant = 'auto', theme, type = 'full', size = 'medium', width,
  maxHeight, className, alt = 'BV Creative Hub', loading = 'eager', priority }: BrandLogoProps) {
  const dark = theme ? theme === 'dark' : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const ink = variant === 'auto' ? (dark ? 'white' : 'blue') : variant;
  const intrinsic = ink === 'blue' ? 461 : 460;
  return <img data-brand={type} data-variant={ink} alt={alt} aria-hidden={alt === '' || undefined}
    className={className} src={brandUrl(type, ink)} width={intrinsic} height={type === 'full' ? intrinsic : 246}
    loading={loading} fetchPriority={priority ? 'high' : 'auto'}
    style={{ width: width ?? sizes[type][size], maxWidth: '100%', height: 'auto', maxHeight, objectFit: 'contain', flexShrink: 0 }} />;
}
