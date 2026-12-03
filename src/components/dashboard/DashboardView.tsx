import React from 'react';
import { 
  CreativeRequest, 
  Department, 
  UserProfile 
} from '../../types';
import { formatMetric, calculateProductivityMetrics, STATUS_LABELS, STATUS_COLORS } from '../../utils/workflow';
import { getSlaStatus } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { 
  AlertCircle, 
  CheckCircle2, 
  Layers, 
  ArrowUpRight, 
  ChevronRight,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

interface DashboardViewProps {
  metricsOverride?: import('../../types').DashboardMetrics;
  requests: CreativeRequest[];
  departments: Department[];
  currentUser: UserProfile;
  onSelectRequest: (id: string) => void;
  onOpenAttention: (attention: 'approval' | 'critical' | 'unassigned') => void;
  onNavigateToTab: (tab: 'solicitacoes' | 'kanban' | 'aprovacoes' | 'relatorios') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metricsOverride,
  requests,
  departments,
  currentUser,
  onSelectRequest,
  onNavigateToTab,
  onOpenAttention,
}) => {
  const metrics = metricsOverride ?? calculateProductivityMetrics(
    requests,
    departments.map(d => ({ id: d.id, name: d.name, color: d.color }))
  );

  const criticalSlaRequests = requests
    .filter(r => r.status !== 'approved' && !r.archived_at)
    .map(r => ({ request: r, sla: getSlaStatus(r.deadline, false) }))
    .filter(item => item.sla.status === 'critical' || item.sla.status === 'overdue');

  const attention = [
    { id: 'approval', label: 'Aprovações pendentes', count: metrics.inReviewRequests, icon: ShieldCheck, action: 'Ver demandas em aprovação' },
    { id: 'critical', label: 'Prazos em risco', count: metrics.criticalDeadlineRequests, icon: AlertCircle, action: 'Ver prazos em risco' },
    { id: 'unassigned', label: 'Sem responsável', count: metrics.unassignedRequests, icon: UserRound, action: 'Ver demandas sem responsável' },
  ] as const;
  const largestDepartmentVolume = Math.max(1, ...metrics.requestsByDepartment.map(item => item.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-[var(--bv-text)] [overflow-wrap:anywhere]">
            Olá, {currentUser.name.trim().split(/\s+/)[0]}!
          </h2>
          <p className="mt-1 text-sm text-[var(--bv-text-muted)]">Acompanhe a operação criativa e os prazos da equipe.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => onNavigateToTab('kanban')}>Ver Kanban</Button>
      </div>

      <section aria-labelledby="dashboard-attention" className="space-y-3">
        <h3 id="dashboard-attention" className="text-base font-bold text-[var(--bv-text)]">Prioridades da equipe</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {attention.map(({ id, label, count, icon: Icon, action }) => (
            <button key={id} type="button" onClick={() => onOpenAttention(id)} aria-label={action + ', ' + count}
              className="hub-panel group rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-[var(--bv-focus)] dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)]">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-[var(--bv-text)]">{label}</span>
                <Icon aria-hidden="true" className="size-5 shrink-0 text-[var(--bv-link)]" />
              </div>
              <div className="mt-2 flex items-end justify-between gap-3">
                <span className="text-3xl font-bold tabular-nums text-[var(--bv-text)]">{count}</span>
                <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-slate-500 group-hover:text-blue-600 dark:text-slate-300" />
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Card 1: Total Demandas */}
        <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm hover:border-slate-400 dark:hover:border-slate-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--bv-text-muted)] uppercase tracking-wider">Demandas Ativas</span>
            <div className="p-2 bg-[var(--bv-selection)] rounded-lg text-[var(--bv-link)]">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[var(--bv-text)]">{metrics.totalRequests - metrics.completedRequests}</span>
          </div>
          <p className="text-[11px] text-[var(--bv-text-muted)] mt-1">
            {metrics.completedRequests} concluídas no total
          </p>
        </div>

        {/* Card 4: Taxa de Aprovação de Primeira */}
        <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm hover:border-slate-400 dark:hover:border-slate-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--bv-text-muted)] uppercase tracking-wider">Aprovação 1ª Versão</span>
            <div className="p-2 bg-emerald-50 dark:bg-[#B4C70E]/20 rounded-lg text-[var(--bv-success)]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[var(--bv-text)]">{formatMetric(metrics.firstTimeApprovalRate, '%')}</span>
            <span className="text-xs font-medium text-[var(--bv-success)]">Meta: 80%</span>
          </div>
          <p className="text-[11px] text-[var(--bv-text-muted)] mt-1">
            Tempo médio de entrega: {formatMetric(metrics.avgTurnaroundHours, 'h')}
          </p>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Chart: Demandas por Departamento */}
        <div className="lg:col-span-2 hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--bv-text)]">Volume por Departamento Solicitante</h3>
              <p className="text-xs text-[var(--bv-text-muted)]">Distribuição das demandas do Grupo BV</p>
            </div>
            <span className="shrink-0 text-xs tabular-nums text-[var(--bv-text-muted)]">{metrics.totalRequests} no total</span>
          </div>

          {metrics.requestsByDepartment.length > 0 ? (
            <ul className="divide-y divide-[var(--bv-border-subtle)]">
              {metrics.requestsByDepartment.map(({ department, count, color }, index) => (
                <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 text-sm sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
                  <span className="font-medium [overflow-wrap:anywhere]">{department}</span>
                  <div aria-hidden="true" className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-[var(--bv-card-subtle)] sm:col-span-1 sm:row-auto">
                    <div className="h-full rounded-full" style={{ width: `${100 * count / largestDepartmentVolume}%`, backgroundColor: color || 'var(--bv-link)' }} />
                  </div>
                  <span className="col-start-2 row-start-1 font-semibold tabular-nums sm:col-start-3">{count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-sm text-[var(--bv-text-muted)]">Nenhuma demanda no período.</p>
          )}
        </div>

        {/* Right Chart: Pipeline por Status */}
        <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-[var(--bv-text)]">Funil de Produção</h3>
              <button 
                onClick={() => onNavigateToTab('kanban')} 
                className="text-xs text-[var(--bv-link)] hover:underline font-semibold"
              >
                Abrir Kanban
              </button>
            </div>
            <p className="text-xs text-[var(--bv-text-muted)] mb-4">Etapas da esteira de design</p>

            <div className="space-y-3">
              {metrics.requestsByStatus.map((item) => {
                const percentage = metrics.totalRequests > 0 ? Math.round((item.count / metrics.totalRequests) * 100) : 0;
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--bv-text-muted)] flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        {item.label}
                      </span>
                      <span className="font-semibold text-[var(--bv-text)]">{item.count} ({percentage}%)</span>
                    </div>
                    <div className="w-full bg-[var(--bv-card-subtle)] h-2 rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-500" 
                        style={{ width: `${percentage}%`, backgroundColor: item.color }} 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--bv-border-subtle)] mt-4 flex items-center justify-between text-xs text-[var(--bv-text-muted)]">
            <span>Taxa de SLA Cumprido</span>
            <span className="font-bold text-[var(--bv-success)]">{formatMetric(metrics.onTimeDeliveryRate, '%')}</span>
          </div>
        </div>
      </div>

      {/* Critical SLA & Urgent Demands Banner */}
      {criticalSlaRequests.length > 0 && (
        <div className="hub-panel bg-[var(--bv-surface)] rounded-xl border border-amber-200 dark:border-amber-900/60 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-amber-50/60 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/50 flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 text-[var(--bv-warning)]" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Demandas com SLA em Atenção / Crítico</h3>
            </div>
            <span className="text-xs text-amber-800 dark:text-amber-300 font-medium">{criticalSlaRequests.length} solicitações</span>
          </div>

          <div className="divide-y divide-[var(--bv-border-subtle)]">
            {criticalSlaRequests.slice(0, 4).map(({ request, sla }) => (
              <div 
                key={request.id} 
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs font-bold px-2 py-1 bg-[var(--bv-card-subtle)] text-[var(--bv-text-muted)] rounded-md">
                    {request.code}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--bv-text)] [overflow-wrap:anywhere]">
                      {request.title}
                    </h4>
                    <p className="text-[11px] text-[var(--bv-text-muted)] mt-0.5">
                      Solicitante: {request.requester_name} • Responsável pela execução: {request.assignee_name || 'Aguardando alocação'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <Badge variant={sla.status === 'overdue' ? 'danger' : 'warning'} dot>
                    {sla.label}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => onSelectRequest(request.id)} icon={<ChevronRight className="w-4 h-4" />}>
                    Detalhes
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
