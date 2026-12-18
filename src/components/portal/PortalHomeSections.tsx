import { BrandLogo } from '../BrandLogo';
import type { ReactNode } from 'react';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import type { NotificationItem } from '../../types';
import { Button } from '../ui/Button';
import { PortalError, PortalLoading, portalMuted, portalPanel, portalTimestamp } from './shared';

export function PortalWelcome({ name, title, description, actions }: {
  name: string; title: ReactNode; description: string; actions: ReactNode;
}) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  return (
    <section className="portal-hero rounded-[1.65rem] px-5 py-8 sm:px-9 sm:py-11 lg:px-12 lg:py-14" aria-labelledby="portal-welcome">
      <div className="portal-hero-art" aria-hidden="true"><span /><span /><span /></div>
      <div className="relative z-10 max-w-[43rem]">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-[#e1ed9c]">
          <BrandLogo variant="white" width={94} className="md:hidden" /><span className="hidden md:inline">Departamento Criativo BV</span>
        </p>
        <p className="mt-5 text-sm font-semibold text-white/85">{greeting}, {name.trim().split(/\s+/)[0]}.</p>
        <h2 id="portal-welcome" className="portal-hero-title mt-2 text-white">{title}</h2>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">{description}</p>
        <div className="mt-6 flex flex-wrap gap-3">{actions}</div>
      </div>
    </section>
  );
}

interface QuickAction<Tab extends string> {
  tab: Tab;
  title: string;
  description: string;
  icon: LucideIcon;
}

export function PortalQuickAccess<Tab extends string>({ actions, onNavigate }: {
  actions: readonly QuickAction<Tab>[];
  onNavigate: (tab: Tab) => void;
}) {
  return (
    <section aria-labelledby="portal-quick">
      <h2 id="portal-quick" className="mb-3 text-lg font-bold sm:text-xl">Acesso rápido</h2>
      <div className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${actions.length === 5 ? 'xl:grid-cols-5' : ''}`}>
        {actions.map(({ tab, title, description, icon: Icon }, index) => (
          <button type="button" key={tab} onClick={() => onNavigate(tab)}
            className="portal-quick hub-panel group flex min-h-28 min-w-0 flex-col justify-between gap-3 rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-3.5 text-left sm:p-4"
            style={{ animationDelay: `${index * 35}ms` }}>
            <span className="flex w-full items-center justify-between gap-2">
              <span className="portal-icon grid size-9 place-items-center rounded-xl"><Icon aria-hidden="true" className="size-4" /></span>
              <ArrowRight aria-hidden="true" className="size-4 text-[var(--bv-text-muted)] transition-transform motion-safe:group-hover:translate-x-1" />
            </span>
            <span><span className="block text-sm font-bold">{title}</span><span className="mt-1 block text-xs leading-relaxed text-[var(--bv-text-muted)]">{description}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function PortalRecentActivity({ notifications, loading, error, onRetry, onOpen, onViewAll }: {
  notifications: NotificationItem[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onOpen: (item: NotificationItem) => void;
  onViewAll?: () => void;
}) {
  return (
    <section aria-labelledby="portal-recent" className={portalPanel}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="portal-recent" className="text-lg font-bold">Atividades recentes</h2>
        {onViewAll && <Button variant="ghost" size="sm" onClick={onViewAll}>Ver todas</Button>}
      </div>
      {error && <PortalError message={error} onRetry={onRetry} />}
      {loading && !error && !notifications.length && <PortalLoading label="Carregando atividades" />}
      {!loading && !notifications.length && !error && <p className={portalMuted}>As próximas atualizações aparecerão aqui.</p>}
      <ul className="divide-y divide-[var(--bv-border-subtle)]">
        {notifications.slice(0, 4).map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => onOpen(item)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg py-2 text-left hover:text-[var(--bv-chart-blue)]">
              <span className="min-w-0">
                <span className="block break-words text-sm font-semibold">{item.title}</span>
                <span className="block text-xs text-[var(--bv-text-muted)]">{item.request_code ? item.request_code + ' · ' : ''}{portalTimestamp.format(new Date(item.created_at))}</span>
              </span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
