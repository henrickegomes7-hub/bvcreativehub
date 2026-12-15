import { Ellipsis, type LucideIcon } from 'lucide-react';
import type { NavTab } from './Sidebar';
import './mobile-liquid-glass.css';

export interface DockDestination {
  id: NavTab;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function MobileLiquidGlassNav({ items, active, overflow, open, onNavigate, onMore }: {
  items: DockDestination[]; active: NavTab; overflow: DockDestination[]; open: boolean;
  onNavigate: (tab: NavTab) => void; onMore: () => void;
}) {
  const activeIndex = items.findIndex(item => item.id === active);
  const moreActive = activeIndex === -1;
  const hiddenBadge = overflow.find(item => item.id === 'notificacoes' || item.id === 'aprovacoes')?.badge;
  return <nav aria-label="Navegação inferior" inert={open} className="mobile-glass-dock md:hidden">
    <span aria-hidden="true" className="mobile-glass-lens"
      style={{ width: `${100 / (items.length + 1)}%`, transform: `translateX(${100 * (moreActive ? items.length : activeIndex)}%)` }} />
    {items.map(({ id, label, icon: Icon, badge }) => <button key={id} type="button"
      aria-current={id === active ? 'page' : undefined} onClick={() => onNavigate(id)}>
      <span className="relative"><Icon aria-hidden="true" />{badge ? <span className="mobile-glass-badge">{badge}</span> : null}</span>
      <span>{label}</span>
    </button>)}
    <button id="hub-mobile-menu-toggle" type="button" aria-expanded={open} aria-controls="hub-sidebar"
      aria-current={moreActive ? 'location' : undefined} onClick={onMore}>
      <span className="relative"><Ellipsis aria-hidden="true" />{hiddenBadge ? <span className="mobile-glass-badge">{hiddenBadge}</span> : null}</span>
      <span>Mais</span>
    </button>
  </nav>;
}
