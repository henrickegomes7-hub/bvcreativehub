import { MyPendingRequests } from '../dashboard/MyPendingRequests';
import { ArrowDownRight, CalendarDays, CircleHelp, ClipboardCheck, Layers, Plus, Radio } from 'lucide-react';
import type { NotificationItem, RequestStatus, UserProfile } from '../../types';
import type { PortalSummary } from '../../types/portal';
import { apiClient } from '../../services/apiClient';
import { calendarDate, formatCalendarDate } from '../../utils/portal';
import { Button } from '../ui/Button';
import type { PortalTab } from './navigation';
import { PortalQuickAccess, PortalRecentActivity, PortalWelcome } from './PortalHomeSections';
import { PortalError, PortalLoading, portalMuted, portalPanel, usePortalData } from './shared';

const quickActions = [
  { tab: 'nova', title: 'Criar solicitação', description: 'Envie um briefing ao time criativo.', icon: Plus },
  { tab: 'solicitacoes', title: 'Acompanhar solicitações', description: 'Confira etapas, prazos e comentários.', icon: Layers },
  { tab: 'aprovacoes', title: 'Revisar aprovações', description: 'Envie seu parecer sobre os materiais.', icon: ClipboardCheck },
  { tab: 'calendario', title: 'Calendário editorial', description: 'Confira campanhas e prazos de entrega.', icon: CalendarDays },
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
  onSelectRequest: (id: string, approval: boolean) => void;
  openNotification: (item: NotificationItem) => void;
  openRequests: (options: { status?: RequestStatus; attention?: string }) => void;
}

export function PortalHome({ user, summary, summaryError, retrySummary, notifications, notificationError,
  notificationsLoading, retryNotifications, navigate, openNotification, openRequests, onSelectRequest }: HomeProps) {
  const today = calendarDate(new Date());
  const campaigns = usePortalData(today, signal => apiClient.getPortalContent('campaign', {
    from: today, to: '9999-12-31', featured: 'true', limit: '3',
  }, signal));
  const announcements = usePortalData('announcements', signal => apiClient.getPortalContent('announcement', { limit: '6' }, signal));
  const counts = summary?.counts;
  const indicators = [
    { label: 'Em andamento', value: (counts?.in_progress ?? 0) + (counts?.review ?? 0), filters: { attention: 'production' } },
    { label: 'Aguardando triagem', value: counts?.backlog ?? 0, filters: { status: 'backlog' as const } },
    { label: 'Aguardando aprovação', value: counts?.client_approval ?? 0, filters: { status: 'client_approval' as const } },
    { label: 'Concluídas', value: counts?.approved ?? 0, filters: { status: 'approved' as const } },
  ];

  return <div className="space-y-7 sm:space-y-9">
    <PortalWelcome name={user.name} title={<>Grandes ideias<br className="hidden sm:block" /> começam aqui.</>}
      description="Conecte suas necessidades ao Departamento Criativo e transforme ideias em resultados."
      actions={<>
          <Button className="min-h-11 !bg-[#dbe88b] !text-[#101b32] hover:!bg-[#e7f2a6]" onClick={() => navigate('nova')}
            icon={<Plus aria-hidden="true" className="size-4" />}>Nova solicitação</Button>
          <Button variant="outline" className="min-h-11 !border-white/35 !bg-white/10 !text-white hover:!bg-white/20"
            onClick={() => openRequests({})}>Acompanhar minhas demandas <ArrowDownRight aria-hidden="true" className="ml-1 size-4" /></Button>
      </>}
    />

    <PortalQuickAccess actions={quickActions} onNavigate={tab => tab === 'solicitacoes' ? openRequests({}) : navigate(tab)} />

    <MyPendingRequests role={user.role} detailOpen={false}
      onSelectRequest={onSelectRequest} />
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

      <PortalRecentActivity notifications={notifications} loading={notificationsLoading} error={notificationError}
        onRetry={retryNotifications} onOpen={openNotification} onViewAll={() => navigate('notificacoes')} />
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
