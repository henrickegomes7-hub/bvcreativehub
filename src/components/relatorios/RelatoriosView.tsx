import React from 'react';
import { CreativeRequest, Department, UserProfile } from '../../types';
import { formatMetric, calculateProductivityMetrics } from '../../utils/workflow';
import { Button } from '../ui/Button';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { BarChart3, Download, Printer, TrendingUp, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';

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
      <div className="hub-panel bg-white dark:bg-[#0E172E] rounded-xl p-5 border border-slate-200 dark:border-[#1F3057] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-blue-50 dark:bg-[#172F62]/30 text-[#172F62] dark:text-blue-300 rounded-md">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Relatórios de Produtividade & SLAs do Departamento
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Métricas de desempenho operacional, tempo de ciclo e conformidade com os SLAs do Grupo BV.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
        <div className="hub-panel bg-white dark:bg-[#0E172E] p-4 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Cumprimento de SLA</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#6b7b00] dark:text-[#B4C70E]">{formatMetric(metrics.onTimeDeliveryRate, '%')}</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-[#19274A] h-1.5 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-[#B4C70E] rounded-full" style={{ width: `${metrics.onTimeDeliveryRate ?? 0}%` }} />
          </div>
        </div>

        <div className="hub-panel bg-white dark:bg-[#0E172E] p-4 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tempo Médio de Ciclo</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{formatMetric(metrics.avgTurnaroundHours, 'h')}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">do briefing ao OK</span>
          </div>
        </div>

        <div className="hub-panel bg-white dark:bg-[#0E172E] p-4 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Aprovação 1ª Versão</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#D26C00]">{formatMetric(metrics.firstTimeApprovalRate, '%')}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">sem retrabalho</span>
          </div>
        </div>

        <div className="hub-panel bg-white dark:bg-[#0E172E] p-4 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total de Entregas</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{metrics.completedRequests}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">peças finalizadas</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">De {metrics.totalRequests} solicitadas</p>
        </div>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Throughput */}
        <div className="hub-panel bg-white dark:bg-[#0E172E] p-5 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-1">
            Vazão Semanal da Equipe (Criadas x Concluídas)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Últimos sete dias, incluindo hoje</p>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.weeklyThroughput} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--bv-border)" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--bv-text-muted)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--bv-text-muted)' }} />
                <Tooltip itemStyle={{ color: "#fff" }} contentStyle={{ backgroundColor: '#172F62', borderRadius: '8px', border: '1px solid #1F3057', color: '#fff', fontSize: '12px' }} />
                <Legend formatter={(label) => <span style={{ color: 'var(--bv-text)' }}>{label}</span>} wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="criadas" name="Novas Demandas" fill="#D26C00" radius={[4, 4, 0, 0]} />
                <Bar dataKey="concluidas" name="Demandas Concluídas" fill="#B4C70E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Throughput by Designer */}
        <div className="hub-panel bg-white dark:bg-[#0E172E] p-5 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-1">
            Produtividade por responsável
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Demandas atribuídas e finalizadas</p>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={designerStats} layout="vertical" margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--bv-border)" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--bv-text-muted)' }} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 12, fill: 'var(--bv-text-muted)' }} />
                <Tooltip itemStyle={{ color: "#fff" }} contentStyle={{ backgroundColor: '#172F62', borderRadius: '8px', border: '1px solid #1F3057', color: '#fff', fontSize: '12px' }} />
                <Legend formatter={(label) => <span style={{ color: 'var(--bv-text)' }}>{label}</span>} wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="concluidas" name="Concluídas" fill="#B4C70E" stackId="a" />
                <Bar dataKey="emAndamento" name="Em Andamento" fill="var(--bv-chart-blue)" stackId="a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
