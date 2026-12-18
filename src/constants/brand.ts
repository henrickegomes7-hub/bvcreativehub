export type BrandInk = 'white' | 'blue';
export type BrandShape = 'full' | 'symbol';

export function brandUrl(type: BrandShape, variant: BrandInk, format: 'png' | 'svg' = 'png') {
  const stem = type === 'full' ? 'logos/bv-creative-hub' : 'symbols/bv-symbol';
  return '/brand/' + stem + '-' + variant + '.' + format + '?v=20261218';
}
