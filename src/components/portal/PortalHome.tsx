import { ArrowDownRight, ArrowRight, CalendarDays, CircleHelp, ClipboardCheck, Layers, Plus, Radio, Sparkles } from 'lucide-react';
import type { NotificationItem, RequestStatus, UserProfile } from '../../types';
import type { PortalSummary } from '../../types/portal';
import { apiClient } from '../../services/apiClient';
import { calendarDate, formatCalendarDate } from '../../utils/portal';
import { Button } from '../ui/Button';
import type { PortalTab } from './navigation';
import { PortalError, PortalLoading, portalMuted, portalPanel, portalTimestamp, usePortalData } from './shared';

const quickActions = [
  { tab: 'nova', title: 'Criar solicitação', description: 'Envie um briefing ao time criativo.', icon: Plus },
  { tab: 'solicitacoes', title: 'Acompanhar solicitações', description: 'Confira etapas, prazos e comentários.', icon: Layers },
  { tab: 'aprovacoes', title: 'Revisar aprovações', description: 'Envie seu parecer sobre os materiais.', icon: ClipboardCheck },
  { tab: 'calendario', title: 'Consultar calendário', description: 'Planeje suas próximas demandas.', icon: CalendarDays },
  { tab: 'ajuda', title: 'Central de Ajuda', description: 'Encontre orientações para cada etapa.', icon: CircleHelp },
] as const;

interface HomeProps {
  user: UserProfile;
  summary?: PortalSummary;
  summaryError?: string;
  retrySummary: () => void;
  notifications: NotificationItem[];
  notificationError: string;
  notificationsLoading: boolean;
  retryNotifications: () => void;
  navigate: (tab: PortalTab, id?: string) => void;
  openNotification: (item: NotificationItem) => void;
  openRequests: (options: { status?: RequestStatus; attention?: string }) => void;
}

export function PortalHome({ user, summary, summaryError, retrySummary, notifications, notificationError,
  notificationsLoading, retryNotifications, navigate, openNotification, openRequests }: HomeProps) {
  const today = calendarDate(new Date());
  const campaigns = usePortalData(today, signal => apiClient.getPortalContent('campaign', {
    from: today, to: '9999-12-31', featured: 'true', limit: '3',
  }, signal));
  const announcements = usePortalData('announcements', signal => apiClient.getPortalContent('announcement', { limit: '6' }, signal));
  const hour = new Date().getHours();
  const name = user.name.trim().split(/\s+/)[0];
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const counts = summary?.counts;
  const indicators = [
    { label: 'Em andamento', value: (counts?.in_progress ?? 0) + (counts?.review ?? 0), filters: { attention: 'production' } },
    { label: 'Aguardando triagem', value: counts?.backlog ?? 0, filters: { status: 'backlog' as const } },
    { label: 'Aguardando aprovação', value: counts?.client_approval ?? 0, filters: { status: 'client_approval' as const } },
    { label: 'Concluídas', value: counts?.approved ?? 0, filters: { status: 'approved' as const } },
  ];

  return <div className="space-y-7 sm:space-y-9">
    <section className="portal-hero rounded-[1.65rem] px-5 py-8 sm:px-9 sm:py-11 lg:px-12 lg:py-14" aria-labelledby="portal-welcome">
      <div className="portal-hero-art" aria-hidden="true"><span /><span /><span /></div>
      <div className="relative z-10 max-w-[43rem]">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-[#e1ed9c]">
          <Sparkles aria-hidden="true" className="size-4" /> Departamento Criativo BV
        </p>
        <p className="mt-5 text-sm font-semibold text-white/85">{greeting}, {name}.</p>
        <h2 id="portal-welcome" className="portal-hero-title mt-2 text-white">Grandes ideias<br className="hidden sm:block" /> começam aqui.</h2>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
          Conecte suas necessidades ao Departamento Criativo e transforme ideias em resultados.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button className="min-h-11 !bg-[#dbe88b] !text-[#101b32] hover:!bg-[#e7f2a6]" onClick={() => navigate('nova')}
            icon={<Plus aria-hidden="true" className="size-4" />}>Nova solicitação</Button>
          <Button variant="outline" className="min-h-11 !border-white/35 !bg-white/10 !text-white hover:!bg-white/20"
            onClick={() => openRequests({})}>Acompanhar minhas demandas <ArrowDownRight aria-hidden="true" className="ml-1 size-4" /></Button>
        </div>
      </div>
    </section>

    <section aria-labelledby="portal-quick">
      <h2 id="portal-quick" className="mb-3 text-lg font-bold sm:text-xl">Acesso rápido</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {quickActions.map(({ tab, title, description, icon: Icon }, index) => (
          <button type="button" key={tab} onClick={() => tab === 'solicitacoes' ? openRequests({}) : navigate(tab)}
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

    <div className="grid gap-4 xl:grid-cols-[.85fr_1.15fr]">
      <section aria-labelledby="portal-summary" className={portalPanel}>
        <h2 id="portal-summary" className="mb-3 text-lg font-bold">Minhas demandas</h2>
        {summaryError && <PortalError message={summaryError} onRetry={retrySummary} />}
        {!summary && !summaryError && <PortalLoading label="Carregando resumo das demandas" />}
        {summary?.total === 0 && <p className={portalMuted}>Suas demandas aparecerão aqui depois do primeiro envio.</p>}
        {summary && summary.total > 0 && <div className="grid grid-cols-2 gap-2">
          {indicators.map(item => <button type="button" key={item.label} onClick={() => openRequests(item.filters)}
            className="min-h-20 min-w-0 rounded-xl border border-[var(--bv-border-subtle)] bg-[var(--bv-card-subtle)] p-3 text-left hover:border-[var(--bv-chart-blue)]">
            <span className="block text-xl font-bold tabular-nums">{item.value}</span>
            <span className="text-xs text-[var(--bv-text-muted)]">{item.label}</span>
          </button>)}
        </div>}
      </section>

      <section aria-labelledby="portal-recent" className={portalPanel}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="portal-recent" className="text-lg font-bold">Atividades recentes</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('notificacoes')}>Ver todas</Button>
        </div>
        {notificationError && <PortalError message={notificationError} onRetry={retryNotifications} />}
        {notificationsLoading && !notificationError && <PortalLoading label="Carregando atividades" />}
        {!notificationsLoading && !notifications.length && !notificationError && <p className={portalMuted}>As próximas atualizações aparecerão aqui.</p>}
        <ul className="divide-y divide-[var(--bv-border-subtle)]">
          {notifications.slice(0, 4).map(item => <li key={item.id}>
            <button type="button" onClick={() => openNotification(item)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg py-2 text-left hover:text-[var(--bv-chart-blue)]">
              <span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span>
                <span className="block text-xs text-[var(--bv-text-muted)]">{item.request_code ? item.request_code + ' · ' : ''}{portalTimestamp.format(new Date(item.created_at))}</span>
              </span><ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </button>
          </li>)}
        </ul>
      </section>
    </div>

    <div className="grid gap-4 xl:grid-cols-2">
      <section aria-labelledby="portal-featured" className={portalPanel}>
        <h2 id="portal-featured" className="mb-3 flex items-center gap-2 text-lg font-bold"><CalendarDays aria-hidden="true" className="size-5" /> Campanhas em destaque</h2>
        {campaigns.loading && <PortalLoading />}
        {campaigns.error && <PortalError message={campaigns.error} onRetry={campaigns.retry} />}
        {campaigns.data?.items.length === 0 && <p className={portalMuted}>Nenhuma campanha em destaque no momento.</p>}
        <ul className="space-y-2">{campaigns.data?.items.slice(0, 3).map(item => <li key={item.id}>
          <button onClick={() => navigate('calendario', item.id)} className="w-full rounded-xl border border-[var(--bv-border)] p-3 text-left hover:border-[var(--bv-chart-blue)]">
            {item.has_cover && <img src={'/api/portal/content/' + item.id + '/cover'} alt="" loading="lazy" className="mb-3 aspect-[3/1] w-full rounded-lg object-cover" />}
            <span className="block text-xs font-semibold text-[var(--bv-text-muted)]">{item.category} · {formatCalendarDate(item.starts_on!)} a {formatCalendarDate(item.ends_on!)}</span>
            <span className="mt-1 block break-words font-semibold">{item.title}</span>
            <span className="mt-1 line-clamp-2 break-words text-sm text-[var(--bv-text-muted)]">{item.description}</span>
          </button>
        </li>)}</ul>
      </section>
      <section aria-labelledby="portal-announcements" className={portalPanel}>
        <h2 id="portal-announcements" className="mb-3 flex items-center gap-2 text-lg font-bold"><Radio aria-hidden="true" className="size-5" /> Comunicados</h2>
        {announcements.loading && <PortalLoading />}
        {announcements.error && <PortalError message={announcements.error} onRetry={announcements.retry} />}
        {announcements.data?.items.length === 0 && <p className={portalMuted}>Nenhum comunicado publicado no momento.</p>}
        <ul className="space-y-2">{announcements.data?.items.map(item => <li key={item.id}>
          <button onClick={() => navigate('inicio', item.id)} className="w-full rounded-xl border border-[var(--bv-border)] p-3 text-left hover:border-[var(--bv-chart-blue)]">
            <span className="block break-words text-sm font-bold">{item.title}</span>
            <span className="mt-1 line-clamp-2 break-words text-sm text-[var(--bv-text-muted)]">{item.description}</span>
          </button>
        </li>)}</ul>
      </section>
    </div>
  </div>;
}
