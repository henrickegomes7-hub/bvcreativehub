import React, { useState } from 'react';
import { CreativeRequest, Department, RequestStatus, UserProfile } from '../../types';
import { normalizeAssetFormat } from '../../constants/assetFormats';
import { STATUS_SEQUENCE, STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS, canTransition } from '../../utils/workflow';
import { getRequestSla } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { 
  ArrowRight, 
  ArrowLeft, 
  Upload,
  MessageSquare, 
  Clock,
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';

interface KanbanViewProps {
  requests: CreativeRequest[];
  departments: Department[];
  currentUser: UserProfile;
  onSelectRequest: (id: string) => void;
  onUpdateStatus: (id: string, status: RequestStatus) => void;
}

export const KanbanView: React.FC<KanbanViewProps> = ({
  requests,
  departments,
  currentUser,
  onSelectRequest,
  onUpdateStatus,
}) => {
  const [filterDept, setFilterDept] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');

  const filteredRequests = requests.filter(r => {
    if (filterDept !== 'all' && r.department_id !== filterDept) return false;
    if (filterPriority !== 'all' && r.priority !== filterPriority) return false;
    return true;
  });

  const handleMove = (req: CreativeRequest, direction: 'forward' | 'backward', e: React.MouseEvent) => {
    e.stopPropagation();
    const currentIndex = STATUS_SEQUENCE.indexOf(req.status);
    const targetIndex = direction === 'forward' ? currentIndex + 1 : currentIndex - 1;

    if (targetIndex < 0 || targetIndex >= STATUS_SEQUENCE.length) return;

    const targetStatus = STATUS_SEQUENCE[targetIndex];
    const check = canTransition(req.status, targetStatus, currentUser.role);

    if (!check.allowed) {
      alert(check.reason || 'Movimentação não permitida pelas regras da esteira.');
      return;
    }

    onUpdateStatus(req.id, targetStatus);
  };

  return (
    <div className="space-y-4">
      {/* Kanban Header & Filters */}
      <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-4 border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[var(--bv-text-muted)]">Filtrar Quadro:</span>

          <select
            aria-label="Filtrar por departamento"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            className="hub-field h-11 w-full min-w-0 max-w-full rounded-lg border px-3 text-sm sm:w-auto"
          >
            <option value="all">Todos Departamentos</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <select
            aria-label="Filtrar por prioridade"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="hub-field h-11 w-full min-w-0 max-w-full rounded-lg border px-3 text-sm sm:w-auto"
          >
            <option value="all">Todas Prioridades</option>
            <option value="urgent">Urgente</option>
            <option value="high">Alta</option>
            <option value="medium">Média</option>
            <option value="low">Baixa</option>
          </select>
        </div>

      </div>

      {/* Kanban Board Horizontal Scroll */}
      <div className="grid max-w-full auto-cols-[minmax(230px,80vw)] grid-flow-col items-start gap-3 overflow-x-auto p-1 pb-4 md:auto-cols-auto md:grid-flow-row md:grid-cols-2 md:gap-4 xl:grid-cols-3 2xl:grid-cols-5">
        {STATUS_SEQUENCE.map((colStatus, colIndex) => {
          const colRequests = filteredRequests.filter(r => r.status === colStatus);
          const colColor = STATUS_COLORS[colStatus];

          return (
            <div
              key={colStatus}
              className="hub-kanban-column flex min-w-0 flex-col rounded-xl border p-3"
            >
              {/* Column Title */}
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--bv-border)]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colColor }} />
                  <h3 className="text-sm font-semibold text-[var(--bv-text)]">
                    {STATUS_LABELS[colStatus]}
                  </h3>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--bv-surface)] text-[var(--bv-text-muted)] shadow-2xs">
                  {colRequests.length}
                </span>
              </div>

              {/* Cards List */}
              <div className="space-y-3">
                {colRequests.length === 0 ? (
                  <div className="h-32 flex items-center justify-center text-center p-4 border border-dashed border-slate-400/80 dark:border-[var(--bv-border)] rounded-lg text-[11px] text-[var(--bv-text-muted)]">
                    Nenhuma tarefa nesta etapa
                  </div>
                ) : (
                  colRequests.map((req) => {
                    const sla = getRequestSla(req);
                    const dept = departments.find(d => d.id === req.department_id);
                    const pColors = PRIORITY_COLORS[req.priority];

                    return (
                      <div
                        key={req.id}

                        className="hub-panel space-y-2.5 rounded-lg border p-3.5"
                      >
                        {/* Top Meta */}
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-bold text-[var(--bv-text-muted)] bg-[var(--bv-card-subtle)] px-1.5 py-0.5 rounded">
                            {req.code}
                          </span>
                          <span
                            className="font-bold text-[10px] px-1.5 py-0.2 rounded border"
                            style={{ backgroundColor: pColors.bg, color: pColors.text, borderColor: pColors.border }}
                          >
                            {PRIORITY_LABELS[req.priority]}
                          </span>
                        </div>

                        {/* Title */}
                        <h4 className="text-sm font-bold text-[var(--bv-text)]">
                          <button type="button" onClick={() => onSelectRequest(req.id)} className="text-left hover:text-[var(--bv-link)] hover:underline [overflow-wrap:anywhere]">{req.title}</button>
                        </h4>

                        {/* Department & Format Tag */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span 
                            className="inline-block max-w-full rounded bg-[var(--bv-card-subtle)] px-1.5 py-0.5 font-medium [overflow-wrap:anywhere]"
                            style={{ borderInlineStart: `3px solid ${dept?.color || 'var(--bv-blue)'}` }}
                          >
                            {dept?.name || 'BV'}
                          </span>
                          <span className="max-w-full rounded bg-[var(--bv-card-subtle)] px-1.5 py-0.5 text-[var(--bv-text-muted)] [overflow-wrap:anywhere]">
                            {normalizeAssetFormat(req.format)}
                          </span>
                        </div>

                        {/* SLA Indicator */}
                        <div className="pt-1 border-t border-[var(--bv-border-subtle)] flex items-center justify-between text-[10px]">
                          <Badge 
                            variant={sla.isOverdue ? 'danger' : sla.status === 'critical' ? 'warning' : 'neutral'}
                            size="sm"
                            dot
                          >
                            <span className="text-sm">{sla.label}</span>
                          </Badge>

                          <div className="flex items-center gap-2 text-slate-400">
                            {req.comments.length > 0 && (
                              <span className="flex items-center gap-0.5">
                                <MessageSquare className="w-3 h-3" /> {req.comments.length}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bottom Footer: Execution owner & Action Arrows */}
                        <div className="pt-2 border-t border-[var(--bv-border-subtle)] flex items-center justify-between">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <div aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--bv-card-subtle)] text-xs font-bold text-[var(--bv-text-muted)]">
                              {req.assignee_name ? req.assignee_name.charAt(0) : '?'}
                            </div>
                            <span className="min-w-0 text-xs font-medium text-[var(--bv-text-muted)] [overflow-wrap:anywhere]">
                              {req.assignee_name || 'Sem responsável'}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {colIndex > 0 && (
                              <button
                                onClick={(e) => handleMove(req, 'backward', e)}
                                aria-label="Voltar etapa"
                                className="grid size-9 place-items-center rounded-lg text-[var(--bv-link)] hover:bg-[var(--bv-selection)]"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {colIndex < STATUS_SEQUENCE.length - 1 && (
                              <button
                                onClick={(e) => handleMove(req, 'forward', e)}
                                aria-label="Avançar etapa"
                                className="grid size-9 place-items-center rounded-lg text-[var(--bv-link)] hover:bg-[var(--bv-selection)]"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
