import { DashboardSections } from './DashboardSections';
import { WorkloadPanel } from './WorkloadPanel';
import React from 'react';
import { 
  CreativeRequest, 
  Department, 
  UserProfile 
} from '../../types';
import { approvalDuration, formatMetric, calculateProductivityMetrics, STATUS_LABELS, STATUS_COLORS } from '../../utils/workflow';
import { getSlaStatus } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { 
  AlertCircle, 
  CheckCircle2, 
  Layers, 
  TrendingUp, 
  ArrowUpRight, 
  ChevronRight,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  CartesianGrid,
  Cell,
  PieChart,
  Pie
} from 'recharts';

interface DashboardViewProps {
  metricsOverride?: import('../../types').DashboardMetrics;
  requests: CreativeRequest[];
  departments: Department[];
  currentUser: UserProfile;
  users: UserProfile[];
  onSelectRequest: (id: string) => void;
  onOpenAttention: (attention: 'approval' | 'critical' | 'unassigned') => void;
  onNavigateToTab: (tab: 'solicitacoes' | 'kanban' | 'aprovacoes' | 'relatorios') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metricsOverride,
  requests,
  departments,
  currentUser,
  users,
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

  return (
    <div className="space-y-6">
      {/* Welcome Banner - Azul #172F62 conforme identidade visual BV */}
      <div className="bg-[#172F62] rounded-2xl p-4 text-white sm:p-6 shadow-xl relative overflow-hidden border border-[#172F62]">
        {/* Decorative subtle brand accents in Laranja #D26C00 and Verde #B4C70E */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(circle_at_top_right,rgba(210,108,0,0.25),transparent_70%)] pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-44 h-44 bg-[#B4C70E]/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 p-2 shrink-0 flex items-center justify-center shadow-md backdrop-blur-xs">
              <img
                src="/assets/bv-mark-hd.png"
                alt="Logo Grupo BV"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Olá, {currentUser.name.trim().split(/\s+/)[0]}
              </h2>
              <p className="text-xs text-white/90 mt-1 max-w-xl">
                Central de operações do departamento criativo. Existem <strong className="text-[#F8FAFC] font-semibold">{metrics.inReviewRequests} demandas</strong> aguardando aprovação e <strong className="text-[#F8FAFC] font-semibold">{criticalSlaRequests.length} com prazo crítico</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigateToTab('kanban')}
              className="bg-white/10 hover:bg-white/20 text-white border-white/25 backdrop-blur-xs"
            >
              Ver Kanban
            </Button>
          </div>
        </div>
      </div>

      <DashboardSections account={'staff:' + currentUser.id} sections={[
      { id: 'attention', label: 'Pendências', content: (
      <section aria-labelledby="dashboard-attention" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Resumo executivo</p>
            <h3 id="dashboard-attention" className="mt-1 text-base font-bold text-slate-900 dark:text-white">Prioridades da equipe</h3>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {attention.map(({ id, label, count, icon: Icon, action }) => (
            <button key={id} type="button" onClick={() => onOpenAttention(id)} aria-label={action + ', ' + count}
              className="hub-panel group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-[#1F3057] dark:bg-[#0E172E]">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-slate-800 dark:text-slate-100">{label}</span>
                <span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-[#172F62] dark:bg-[#172F62]/25 dark:text-blue-300">
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <span className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">{count}</span>
                <span className="flex items-center gap-1 text-xs font-semibold text-slate-500 group-hover:text-[#172F62] dark:text-slate-300 dark:group-hover:text-blue-300">
                  Ver fila
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      ) },
      { id: 'summary', label: 'Indicadores de entrega', content: (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Card 1: Total Demandas */}
        <div className="hub-panel rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-[#1F3057] dark:bg-[#0E172E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Demandas Ativas</span>
            <div className="p-2 bg-blue-50 dark:bg-[#172F62]/20 rounded-lg text-[#172F62] dark:text-blue-300">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">{metrics.totalRequests - metrics.completedRequests}</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {metrics.completedRequests} concluídas no total
          </p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-[#172F62] dark:bg-blue-400" style={{ width: `${metrics.totalRequests > 0 ? Math.round((metrics.completedRequests / metrics.totalRequests) * 100) : 0}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {metrics.totalRequests > 0 ? Math.round((metrics.completedRequests / metrics.totalRequests) * 100) : 0}% concluídas
          </p>
        </div>

        {/* Card 4: Taxa de Aprovação de Primeira */}
        <div className="hub-panel rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-[#1F3057] dark:bg-[#0E172E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Aprovação 1ª Versão</span>
            <div className="p-2 bg-emerald-50 dark:bg-[#B4C70E]/20 rounded-lg text-[#6b7b00] dark:text-[#B4C70E]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">{formatMetric(metrics.firstTimeApprovalRate, '%')}</span>
            <span className="text-xs font-medium text-[#6b7b00] dark:text-[#B4C70E]">Meta: 80%</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Tempo médio de entrega: {formatMetric(metrics.avgTurnaroundHours, 'h')}
          </p>
        </div>
        <div className="hub-panel space-y-2 rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-5">
          <h3 className="text-sm font-semibold">Tempo médio de aprovação</h3>
          <p className="text-3xl font-bold">{approvalDuration(metrics.avgApprovalMinutes)}</p>
          <p className="text-xs text-[var(--bv-text-muted)]">Do envio da versão final ao parecer favorável. Base de {metrics.measuredApprovals} de {metrics.completedRequests} entregas.</p>
        </div>
      </div>
      ) },
      { id: 'workload', label: 'Carga e retrabalho', content: (
      <WorkloadPanel requests={requests} users={users} onSelect={onSelectRequest} />

      ) },
      { id: 'charts', label: 'Departamentos e etapas', content: (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Chart: Demandas por Departamento */}
        <div className="lg:col-span-2 hub-panel bg-white dark:bg-[#0E172E] rounded-xl p-5 border border-slate-300/80 dark:border-[#1F3057] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ranking de departamentos</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Em ordem de volume de solicitações</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">Total: {requests.length}</span>
          </div>

          <div className="max-h-96 overflow-y-auto"><div className="w-full" style={{ height: Math.max(256, metrics.requestsByDepartment.length * 38) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.requestsByDepartment} layout="vertical" margin={{ left: 10, right: 30, top: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--bv-border)" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--bv-text-muted)' }} />
                <YAxis dataKey="department" interval={0} type="category" width={120} tick={{ fontSize: 11, fill: 'var(--bv-text-muted)' }} />
                <Tooltip
                  itemStyle={{ color: "#fff" }}
                  contentStyle={{ backgroundColor: '#172F62', borderRadius: '8px', border: '1px solid #1F3057', color: '#fff', fontSize: '12px' }}
                  cursor={{ fill: 'rgba(23,47,98, 0.08)' }}
                />
                <Bar dataKey="count" label={{ position: "right", fill: "var(--bv-text)", fontSize: 12 }} name="Demandas" radius={[0, 4, 4, 0]}>
                  {metrics.requestsByDepartment.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color || '#172F62'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div></div>
        </div>

        {/* Right Chart: Pipeline por Status */}
        <div className="hub-panel bg-white dark:bg-[#0E172E] rounded-xl p-5 border border-slate-300/80 dark:border-[#1F3057] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Funil de Produção</h3>
              <button 
                onClick={() => onNavigateToTab('kanban')} 
                className="text-xs text-[#172F62] dark:text-blue-300 hover:underline font-semibold"
              >
                Abrir Kanban
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Etapas da esteira de design</p>

            <div className="space-y-3">
              {metrics.requestsByStatus.map((item) => {
                const percentage = requests.length > 0 ? Math.round((item.count / requests.length) * 100) : 0;
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        {item.label}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{item.count} ({percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-[#19274A] h-2 rounded-full overflow-hidden">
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

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Taxa de SLA Cumprido</span>
            <span className="font-bold text-[#6b7b00] dark:text-[#B4C70E]">{formatMetric(metrics.onTimeDeliveryRate, '%')}</span>
          </div>
        </div>
      </div>

      ) },
      { id: 'deadlines', label: 'Prazos críticos', content: criticalSlaRequests.length === 0 ? (
        <p className="hub-panel rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-4 text-sm">Nenhuma demanda aberta com prazo crítico ou vencido no período.</p>
      ) : (
        <div className="hub-panel bg-white dark:bg-[#0E172E] rounded-xl border border-amber-200 dark:border-amber-900/60 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-amber-50/60 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/50 flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 text-[#D26C00]" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Demandas com SLA em Atenção / Crítico</h3>
            </div>
            <span className="text-xs text-amber-800 dark:text-amber-300 font-medium">{criticalSlaRequests.length} solicitações</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {criticalSlaRequests.slice(0, 4).map(({ request, sla }) => (
              <button
                key={request.id}
                type="button"
                onClick={() => onSelectRequest(request.id)}
                className="flex w-full flex-col items-stretch justify-between gap-3 p-4 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-500 dark:hover:bg-slate-800/50 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs font-bold px-2 py-1 bg-slate-100 dark:bg-[#131F3D] text-slate-700 dark:text-slate-300 rounded-md">
                    {request.code}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white hover:text-[#172F62] dark:hover:text-blue-300 transition-colors">
                      {request.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Solicitante: {request.requester_name} • Responsável pela execução: {request.assignee_name || 'Aguardando alocação'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-3">
                  <Badge variant={sla.status === 'overdue' ? 'danger' : 'warning'} dot>
                    {sla.label}
                  </Badge>
                  <span className="grid size-8 place-items-center rounded-lg text-slate-500 dark:text-slate-300">
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) },
      ]} />
    </div>
  );
};
