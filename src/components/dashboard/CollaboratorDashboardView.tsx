import { DashboardSections } from './DashboardSections';
import React, { useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, FileText, ArrowRight, MessageSquare } from 'lucide-react';
import { CreativeRequest, RequestStatus, UserProfile } from '../../types';
import { STATUS_COLORS, STATUS_LABELS } from '../../utils/workflow';
import { getSlaStatus } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { apiClient } from '../../services/apiClient';
import { FORMAT_CATEGORIES } from '../../constants/assetFormats';
import { PortalError, PortalHeading, PortalLoading, portalField, portalMuted, portalPanel, usePortalData } from '../portal/shared';

interface CollaboratorDashboardViewProps {
  requests: CreativeRequest[];
  currentUser: UserProfile;
  onSelectRequest: (id: string, showApproval?: boolean) => void;
  filters: Record<string, string>;
  onFiltersChange: (filters: Record<string, string>) => void;
  onNavigateToRequests: (filters: Record<string, string | undefined>) => void;
  onOpenNewRequest: () => void;
}

export const CollaboratorDashboardView: React.FC<CollaboratorDashboardViewProps> = ({
  requests,
  currentUser,
  onSelectRequest,
  filters,
  onFiltersChange,
  onNavigateToRequests,
  onOpenNewRequest,
}) => {
  const [period, setPeriod] = useState(filters.from || filters.to ? 'custom' : 'all');
  const { from = '', to = '' } = filters;
  const result = usePortalData(from + ':' + to, signal => apiClient.getPortalSummary({ from, to }, signal));
  const counts = result.data?.counts;
  const myRequests = requests.filter((request) => request.requester_id === currentUser.id && !request.archived_at);
  const activeRequests = myRequests.filter((request) => request.status !== 'approved');

  const upcomingRequests = activeRequests.filter(request => Number.isFinite(Date.parse(request.deadline)))
    .sort((left, right) => new Date(left.deadline).getTime() - new Date(right.deadline).getTime())
    .slice(0, 4);
  const recentRequests = [...myRequests]
    .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime())
    .slice(0, 5);
  const requestsWithFeedback = myRequests
    .filter(request => request.adjustments_requested)
    .sort((left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at))
    .slice(0, 3);

  const cards = [
    { label: 'Minhas solicitações', value: result.data?.total, icon: FileText, filter: {} },
    { label: 'Em andamento', value: (counts?.in_progress ?? 0) + (counts?.review ?? 0), icon: Clock3, filter: { attention: 'production' } },
    { label: 'Em aprovação', value: counts?.client_approval ?? 0, icon: CheckCircle2, filter: { status: 'client_approval' } },
    { label: 'Concluídas', value: counts?.approved ?? 0, icon: CheckCircle2, filter: { status: 'approved' } },
  ];
  const categories = new Map<string, number>();
  for (const item of result.data?.categories ?? []) {
    const category = FORMAT_CATEGORIES.find(group => (group.options as readonly string[]).includes(item.format))?.label ?? 'Outros formatos';
    categories.set(category, (categories.get(category) ?? 0) + item.count);
  }

  function selectPeriod(value: string) {
    setPeriod(value);
    if (value === 'custom') return;
    if (value === 'all') { onFiltersChange({}); return; }
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date(end);
    start.setHours(0, 0, 0, 0);
    if (value === 'month') start.setDate(1);
    else start.setDate(start.getDate() - Number(value) + 1);
    onFiltersChange({ from: start.toISOString(), to: end.toISOString() });
  }

  return (
    <div className="space-y-6">
      <PortalHeading title="Visão das minhas demandas">Consulte etapas, volume de solicitações e prazos de entrega.</PortalHeading>
      <section className={portalPanel + ' grid gap-3 sm:grid-cols-3'} aria-label="Filtrar indicadores">
        <label className="grid gap-1 text-sm font-semibold">Período de criação
          <select className={portalField} value={period} onChange={event => selectPeriod(event.target.value)}>
            <option value="all">Todo o período</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option>
            <option value="month">Mês atual</option><option value="90">Últimos 90 dias</option><option value="custom">Personalizado</option>
          </select>
        </label>
        {period === 'custom' && (['from', 'to'] as const).map(key => <label key={key} className="grid gap-1 text-sm font-semibold">
          {key === 'from' ? 'De' : 'Até'}
          <input type="date" className={portalField + ' m-0!'} value={filters[key] ? new Date(filters[key]).toLocaleDateString('sv-SE') : ''}
            onChange={event => {
              const date = event.target.value;
              onFiltersChange({ ...filters, [key]: date ? new Date(date + (key === 'from' ? 'T00:00:00' : 'T23:59:59.999')).toISOString() : '' });
            }} />
        </label>)}
      </section>
      {result.loading && <PortalLoading label="Carregando indicadores" />}
      {result.error && <PortalError message={result.error} onRetry={result.retry} />}
      {result.data?.total === 0 && <p className={portalPanel}>Nenhuma solicitação encontrada no período.</p>}

      {requestsWithFeedback.length > 0 && (
        <section aria-labelledby="request-feedback" className="hub-panel rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/60 dark:bg-[#0E172E]">
          <h3 id="request-feedback" className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <MessageSquare aria-hidden="true" className="size-4 text-amber-700 dark:text-amber-300" /> Ajustes solicitados
          </h3>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {requestsWithFeedback.map(request => (
              <li key={request.id}>
                <button type="button" onClick={() => onSelectRequest(request.id, true)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left text-sm hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:text-blue-300">
                  <span className="min-w-0 truncate">{request.title}</span>
                  <span className="shrink-0 text-xs font-medium">Ver parecer</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.data && result.data.total > 0 && <DashboardSections account={'requester:' + currentUser.id} sections={[
      { id: 'summary', label: 'Resumo das solicitações', content: (
      <section aria-label="Resumo das solicitações" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, filter }) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigateToRequests({ from, to, ...filter })}
            className="hub-panel rounded-xl border border-slate-300/80 bg-white p-5 text-left shadow-sm transition-colors hover:border-[#172F62] dark:border-[#1F3057] dark:bg-[#0E172E] dark:hover:border-blue-400"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</span>
              <span className="portal-icon rounded-lg p-2">
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">{value}</p>
          </button>
        ))}
      </section>

      ) },
      { id: 'distribution', label: 'Distribuição das solicitações', content: (
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Distribuição das solicitações">
        <div className={portalPanel}>
          <h3 className="font-bold">Por status</h3>
          <ul className="mt-3 space-y-2">{Object.entries(counts ?? {}).map(([status, count]) => <li key={status} className="flex items-center justify-between gap-3 text-sm">
            <span>{STATUS_LABELS[status as RequestStatus] ?? status}</span><strong>{count}</strong>
          </li>)}</ul>
        </div>
        <div className={portalPanel}>
          <h3 className="font-bold">Solicitações por mês</h3>
          <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto">{result.data.months.map(item => <li key={item.month} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-xs">
            <span>{item.month.slice(5) + '/' + item.month.slice(0, 4)}</span>
            <meter min={0} max={Math.max(...result.data!.months.map(month => month.count), 1)} value={item.count} aria-label={item.month} className="w-full" />
            <strong>{item.count}</strong>
          </li>)}</ul>
        </div>
        <div className={portalPanel}>
          <h3 className="font-bold">Por categoria</h3>
          <ul className="mt-3 space-y-2">{[...categories.entries()].sort((left, right) => right[1] - left[1]).map(([category, count]) =>
            <li key={category} className="flex items-center justify-between gap-3 text-sm"><span>{category}</span><strong>{count}</strong></li>)}</ul>
        </div>
      </section>
      ) },
      { id: 'deadlines', label: 'Indicadores de prazo', content: (
      <section className={portalPanel} aria-label="Indicadores de prazo">
        <h3 className="font-bold">Prazos de demandas abertas</h3>
        <p className={portalMuted}><strong>{result.data.upcoming}</strong> nos próximos sete dias · <strong>{result.data.overdue}</strong> vencidos</p>
      </section>

      ) },
      { id: 'recent', label: 'Prazos e solicitações recentes', content: (
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden hub-panel rounded-xl border border-slate-300/80 bg-white shadow-sm dark:border-[#1F3057] dark:bg-[#0E172E]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Próximos prazos</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Solicitações ainda não concluídas</p>
            </div>
            <CalendarDays className="h-4 w-4 text-[#172F62] dark:text-blue-300" />
          </div>
          {upcomingRequests.length ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingRequests.map((request) => {
                const sla = getSlaStatus(request.deadline);
                return (
                  <button
                    key={request.id}
                    type="button"
                    onClick={() => onSelectRequest(request.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{request.title}</span>
                      <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
                        {request.code} · {new Date(request.deadline).toLocaleString('pt-BR')}
                      </span>
                    </span>
                    <Badge variant={sla.status === 'overdue' ? 'danger' : sla.status === 'critical' ? 'warning' : 'neutral'} dot>
                      {sla.label}
                    </Badge>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Você não tem solicitações com prazo pendente.
            </p>
          )}
        </div>

        <div className="overflow-hidden hub-panel rounded-xl border border-slate-300/80 bg-white shadow-sm dark:border-[#1F3057] dark:bg-[#0E172E]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Solicitações recentes</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Últimas atualizações do seu espaço</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigateToRequests({ from, to })}>
              Ver todas <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
          {recentRequests.length ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentRequests.map((request) => (
                <button
                  key={request.id}
                  type="button"
                  onClick={() => onSelectRequest(request.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{request.title}</span>
                    <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
                      {request.code} · {new Date(request.updated_at).toLocaleDateString('pt-BR')}
                    </span>
                  </span>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: STATUS_COLORS[request.status], color: ['approved', 'client_approval'].includes(request.status) ? '#111820' : undefined }}
                  >
                    {STATUS_LABELS[request.status]}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="px-5 py-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">Você ainda não criou uma solicitação.</p>
              <Button variant="outline" size="sm" onClick={onOpenNewRequest} className="mt-3">
                Criar solicitação
              </Button>
            </div>
          )}
        </div>
      </section>
      ) },
      ]} />}
    </div>
  );
};
