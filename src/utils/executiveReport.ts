import type { DashboardMetrics } from '../types';
import { toCsv } from './csv.js';
import { approvalDuration, formatMetric } from './workflow.js';

export function executiveReport(metrics: DashboardMetrics, filters: Record<string, string>, now = new Date()) {
  const date = (text: string) => new Date(text).toLocaleDateString('pt-BR');
  const period = [
    filters.from ? 'Desde ' + date(filters.from) : '',
    filters.to ? 'Até ' + date(filters.to) : '',
  ].filter(Boolean).join(' · ') || 'Todo o histórico';
  const scope = period + (filters.archived === 'true' ? ' · Inclui arquivadas' : ' · Exclui arquivadas');
  const generated = now.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const approval = { duration: approvalDuration(metrics.avgApprovalMinutes), measured: metrics.measuredApprovals, completed: metrics.completedRequests };
  const indicators = [
    ['Solicitações', metrics.totalRequests],
    ['Concluídas', metrics.completedRequests],
    ['Em revisão ou aprovação', metrics.inReviewRequests],
    ['Prazos críticos ou vencidos', metrics.criticalDeadlineRequests],
    ['Entregas no prazo', formatMetric(metrics.onTimeDeliveryRate, '%')],
    ['Aprovação na primeira versão', formatMetric(metrics.firstTimeApprovalRate, '%')],
    ['Ciclo médio', formatMetric(metrics.avgTurnaroundHours, 'h')],
    ['Tempo médio de aprovação', approval.duration],
    ['Entregas com aprovação medida', metrics.measuredApprovals],
  ];
  const departments = metrics.requestsByDepartment.filter(group => group.count > 0);
  const ranking = departments.map((group, index) => ({
    ...group, position: index + 1,
    share: (group.count / metrics.totalRequests).toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 }),
  }));
  const note = 'A aprovação mede o tempo corrido entre o envio da versão final e o parecer favorável. Só entram entregas com registros válidos da mesma versão.';
  const series = [
    { title: 'Ranking por departamento', headings: ['Posição', 'Departamento', 'Solicitações', 'Concluídas', 'Participação'],
      rows: ranking.map(item => [item.position, item.department, item.count, item.completed, item.share]) },
    { title: 'Etapas', headings: ['Etapa', 'Solicitações'],
      rows: metrics.requestsByStatus.map(item => [item.label, item.count]) },
    { title: 'Últimos sete dias', headings: ['Dia', 'Criadas', 'Concluídas'],
      rows: metrics.weeklyThroughput.map(item => [item.day, item.criadas, item.concluidas]) },
  ];
  return { scope, generated, approval, indicators, ranking, series, note };
}

export function executiveCsv(report: ReturnType<typeof executiveReport>) {
  return toCsv([
    ['BV Creative Hub', 'Resumo executivo'], ['Gerado em', report.generated], ['Período de criação', report.scope],
    [], ['Indicador', 'Valor'], ...report.indicators, [report.note],
    ...report.series.flatMap(section => [[], [section.title], section.headings, ...section.rows]),
  ]);
}
