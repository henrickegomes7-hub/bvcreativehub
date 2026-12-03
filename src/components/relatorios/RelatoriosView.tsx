import React from 'react';
import { CreativeRequest, Department } from '../../types';
import { formatMetric, calculateProductivityMetrics } from '../../utils/workflow';
import { Button } from '../ui/Button';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
} from 'recharts';
import { BarChart3, Download, Printer } from 'lucide-react';

interface RelatoriosViewProps {
  metricsOverride?: import('../../types').DashboardMetrics;
  filters: Record<string,string>;
  requests: CreativeRequest[];
  departments: Department[];
}

export const RelatoriosView: React.FC<RelatoriosViewProps> = ({
  metricsOverride,
  filters,
  requests,
  departments,
}) => {
  const metrics = metricsOverride ?? calculateProductivityMetrics(
    requests,
    departments.map((d) => ({ id: d.id, name: d.name, color: d.color }))
  );

  const designerStats = metrics.requestsByAssignee ?? [];

  const handleExportCsv = () => window.location.assign('/api/requests/export?'+new URLSearchParams(filters));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-[var(--bv-border)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-[var(--bv-selection)] text-[var(--bv-link)] rounded-md">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold text-[var(--bv-text)] tracking-tight">
              Relatórios de Produtividade & SLAs do Departamento
            </h2>
          </div>
          <p className="text-xs text-[var(--bv-text-muted)]">
            Métricas de desempenho operacional, tempo de ciclo e conformidade com os SLAs do Grupo BV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            icon={<Printer className="w-3.5 h-3.5" />}
          >
            Imprimir Relatório
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportCsv}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* 4 Scorecards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="hub-panel bg-[var(--bv-surface)] p-4 rounded-xl border border-[var(--bv-border)] shadow-xs">
          <span className="text-[11px] font-bold text-[var(--bv-text-muted)] uppercase tracking-wider">Cumprimento de SLA</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--bv-success)]">{formatMetric(metrics.onTimeDeliveryRate, '%')}</span>
          </div>
          <div className="w-full bg-[var(--bv-card-subtle)] h-1.5 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-[#B4C70E] rounded-full" style={{ width: `${metrics.onTimeDeliveryRate ?? 0}%` }} />
          </div>
        </div>

        <div className="hub-panel bg-[var(--bv-surface)] p-4 rounded-xl border border-[var(--bv-border)] shadow-xs">
          <span className="text-[11px] font-bold text-[var(--bv-text-muted)] uppercase tracking-wider">Tempo Médio de Ciclo</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--bv-text)]">{formatMetric(metrics.avgTurnaroundHours, 'h')}</span>
            <span className="text-xs text-[var(--bv-text-muted)]">do briefing ao OK</span>
          </div>
        </div>

        <div className="hub-panel bg-[var(--bv-surface)] p-4 rounded-xl border border-[var(--bv-border)] shadow-xs">
          <span className="text-[11px] font-bold text-[var(--bv-text-muted)] uppercase tracking-wider">Aprovação 1ª Versão</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--bv-text)]">{formatMetric(metrics.firstTimeApprovalRate, '%')}</span>
            <span className="text-xs text-[var(--bv-text-muted)]">sem retrabalho</span>
          </div>
        </div>

        <div className="hub-panel bg-[var(--bv-surface)] p-4 rounded-xl border border-[var(--bv-border)] shadow-xs">
          <span className="text-[11px] font-bold text-[var(--bv-text-muted)] uppercase tracking-wider">Total de Entregas</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--bv-text)]">{metrics.completedRequests}</span>
            <span className="text-xs text-[var(--bv-text-muted)]">peças finalizadas</span>
          </div>
          <p className="mt-2 text-xs text-[var(--bv-text-muted)]">De {metrics.totalRequests} solicitadas</p>
        </div>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Throughput */}
        <div className="hub-panel bg-[var(--bv-surface)] p-5 rounded-xl border border-[var(--bv-border)] shadow-xs">
          <h3 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider mb-1">
            Vazão Semanal da Equipe (Criadas x Concluídas)
          </h3>
          <p className="text-xs text-[var(--bv-text-muted)] mb-4">Últimos sete dias, incluindo hoje</p>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.weeklyThroughput} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--bv-border)" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--bv-text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--bv-text-muted)' }} />
                <Tooltip
                  contentStyle={{ background: 'var(--bv-surface)', borderRadius: '8px', borderColor: 'var(--bv-border)', color: 'var(--bv-text)', fontSize: '12px' }}
                  itemStyle={{ color: 'var(--bv-text)' }}
                  cursor={{ fill: 'var(--bv-card-subtle)' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="criadas" name="Novas demandas" fill="var(--bv-link)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="concluidas" name="Demandas concluídas" fill="var(--bv-success)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Throughput by Designer */}
        <div className="hub-panel bg-[var(--bv-surface)] p-5 rounded-xl border border-[var(--bv-border)] shadow-xs">
          <h3 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider mb-1">
            Produtividade por responsável
          </h3>
          <p className="text-xs text-[var(--bv-text-muted)] mb-4">Demandas atribuídas e finalizadas</p>

          {designerStats.length ? (
            <table aria-label="Demandas por responsável" className="w-full table-fixed text-left text-xs">
              <thead className="border-b border-[var(--bv-border)] text-[var(--bv-text-muted)]">
                <tr>
                  <th scope="col" className="w-1/2 pb-2 pr-2 font-medium">Responsável</th>
                  <th scope="col" className="pb-2 px-1 text-right font-medium">Em andamento</th>
                  <th scope="col" className="pb-2 pl-1 text-right font-medium">Concluídas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bv-border-subtle)]">
                {designerStats.map(({ name, emAndamento, concluidas }, index) => (
                  <tr key={index}>
                    <th scope="row" className="py-3 pr-2 font-medium [overflow-wrap:anywhere]">{name}</th>
                    <td className="px-1 text-right tabular-nums">{emAndamento}</td>
                    <td className="pl-1 text-right tabular-nums">{concluidas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="py-4 text-sm text-[var(--bv-text-muted)]">Nenhuma demanda atribuída.</p>
          )}
        </div>
      </div>
    </div>
  );
};
