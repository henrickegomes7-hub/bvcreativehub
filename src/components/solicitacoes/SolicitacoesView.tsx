import React, { useState } from 'react';
import { CreativeRequest, Department, AssetFormat, UserRole } from '../../types';
import { normalizeAssetFormat } from '../../constants/assetFormats';
import { getRequestSla } from '../../utils/sla';
import { getRequestNextAction, needsProductionAdjustments } from '../../utils/requestNextAction';
import { canReview } from '../../utils/requestRules';
import { STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS } from '../../utils/workflow';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { 
  Filter, 
  Eye, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Layers,
  Plus,
} from 'lucide-react';

interface SolicitacoesViewProps {
  filters: Record<string,string>;
  onFiltersChange: (filters: Record<string,string>)=>void;
  requests: CreativeRequest[];
  total: number;
  departments: Department[];
  currentUserId: string;
  currentUserRole: UserRole;
  isAdmin: boolean;
  canCreate: boolean;
  onSelectRequest: (id: string, showApproval?: boolean) => void;
  onEditRequest: (id: string) => void;
  onDeleteRequest: (id: string) => void;
  onOpenNewRequest: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

const filterLabelClass = 'grid min-w-0 gap-1.5 text-sm font-medium text-[var(--bv-text)]';
const filterFieldClass = 'hub-field block h-11 w-full min-w-0 rounded-lg border px-3 text-sm';

export const SolicitacoesView: React.FC<SolicitacoesViewProps> = ({
  filters,
  onFiltersChange,
  requests,
  total,
  departments,
  currentUserId,
  currentUserRole,
  isAdmin,
  canCreate,
  onSelectRequest,
  onEditRequest,
  onDeleteRequest,
  onOpenNewRequest,
  searchQuery,
  onSearchChange,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterCount = Object.entries(filters).filter(([key, value]) => value && value !== 'all' && (key !== 'archived' || value === 'true')).length;
  const dateValue = (key: 'from' | 'to') => filters[key] ? new Date(filters[key]).toLocaleDateString('sv-SE') : '';
  const setDate = (key: 'from' | 'to', value: string) => onFiltersChange({
    ...filters, [key]: value ? new Date(value + (key === 'from' ? 'T00:00:00' : 'T23:59:59.999')).toISOString() : '',
  });
  const selectedDept = filters.department_id ?? 'all';
  const selectedDeptName = departments.find(department => department.id === selectedDept)?.name;
  const selectedStatus = filters.status ?? 'all';
  const selectedPriority = filters.priority ?? 'all';
  const filteredRequests = requests;
  const getFormatLabel = (fmt: AssetFormat) => {
    return normalizeAssetFormat(fmt);
  };

  const canManageRequest = (request: CreativeRequest) =>
    !isAdmin && request.requester_id === currentUserId && request.status !== 'approved' && !request.archived_at;
  const openRequest = (request: CreativeRequest) =>
    onSelectRequest(request.id, !request.archived_at && (
      needsProductionAdjustments(request) || (getRequestNextAction(request).kind === 'review' &&
        (isAdmin || (currentUserRole === 'art_director' && canReview({ id: currentUserId, role: currentUserRole }, request))))
    ));

  return (
    <div className="space-y-4">
      <section aria-label="Filtros e ações de solicitações" className="hub-panel space-y-4 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" className="min-h-11 md:hidden"
              icon={<Filter aria-hidden="true" className="size-4" />} aria-expanded={filtersOpen}
              aria-controls="request-filters" onClick={() => setFiltersOpen(open => !open)}>
              Filtros{filterCount > 0 && ` (${filterCount})`}
            </Button>
            <span className="whitespace-nowrap text-sm text-[var(--bv-text-muted)]" role="status">
              Mostrando <strong>{filteredRequests.length}</strong> de {total}
            </span>
          </div>
          {canCreate && (
            <Button type="button" variant="accent" icon={<Plus aria-hidden="true" className="size-4" />} onClick={onOpenNewRequest}>
              Nova solicitação
            </Button>
          )}
        </div>

        {selectedDeptName && (
          <p className="rounded-lg bg-[var(--bv-selection)] px-3 py-2 text-sm text-[var(--bv-selection-text)] [overflow-wrap:anywhere]">
            <span className="font-semibold">Departamento</span> · {selectedDeptName}
          </p>
        )}
        <div id="request-filters" className={`${filtersOpen ? 'grid' : 'hidden'} grid-cols-1 gap-3 border-t border-[var(--bv-border)] pt-4 sm:grid-cols-2 md:grid md:grid-cols-3 xl:grid-cols-5`}>
          <label className={filterLabelClass}>
            Departamento
            <select aria-label="Departamento" value={selectedDept} onChange={e => onFiltersChange({...filters, department_id: e.target.value})} className={filterFieldClass}>
              <option value="all">Todos</option>
              {departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>
            Status
            <select aria-label="Status" value={selectedStatus} onChange={e => onFiltersChange({...filters, status: e.target.value})} className={filterFieldClass}>
              <option value="all">Todos</option>
              {Object.entries(STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>
            Prioridade
            <select aria-label="Prioridade" value={selectedPriority} onChange={e => onFiltersChange({...filters, priority: e.target.value})} className={filterFieldClass}>
              <option value="all">Todas</option>
              {Object.entries(PRIORITY_LABELS).map(([priority, label]) => <option key={priority} value={priority}>{label}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>
            Desde
            <input type="date" value={dateValue('from')} onChange={e => setDate('from', e.target.value)} className={`m-0! ${filterFieldClass}`} />
          </label>
          <label className={filterLabelClass}>
            Até
            <input type="date" value={dateValue('to')} onChange={e => setDate('to', e.target.value)} className={`m-0! ${filterFieldClass}`} />
          </label>
          <div className="col-span-full flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex min-h-9 items-center gap-2 text-sm text-[var(--bv-text)]">
              <input type="checkbox" checked={filters.archived === 'true'}
                onChange={e => onFiltersChange({...filters, archived: e.target.checked ? 'true' : ''})} />
              Incluir arquivadas
            </label>
            {(filterCount > 0 || searchQuery) && (
              <Button type="button" variant="ghost" size="sm" className="min-h-9" onClick={() => {
                onFiltersChange({});
                onSearchChange('');
              }}>Limpar tudo</Button>
            )}
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {filteredRequests.length === 0 ? (
          <div className="hub-panel rounded-xl border p-8 text-center text-[var(--bv-text-muted)]">
            <Layers className="mx-auto mb-2 h-8 w-8 opacity-50" />
            <p className="font-semibold text-[var(--bv-text-muted)]">Nenhuma demanda encontrada.</p>
            <p className="mt-1 text-xs">Ajuste os filtros ou cadastre uma nova solicitação.</p>
          </div>
        ) : filteredRequests.map((req) => {
          const priority = PRIORITY_COLORS[req.priority];
          const sla = getRequestSla(req);
          const dept = departments.find((d) => d.id === req.department_id);

          return (
            <div
              key={req.id}
              className="hub-panel w-full min-w-0 rounded-xl border p-4 text-left sm:p-5"
            >
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[var(--bv-text-muted)]">{req.code}</p>
                  <h3 className="mt-1 text-base font-bold leading-snug">
                    <button type="button" onClick={() => openRequest(req)} className="max-w-full text-left [overflow-wrap:anywhere] hover:underline">{req.title}</button>
                  </h3>
                  <p className="mt-1 text-sm text-[var(--bv-text-muted)] [overflow-wrap:anywhere]">{getFormatLabel(req.format)}</p>
                  {req.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">
                    {req.tags.slice(0, 2).map((tag, index) => <span key={index} className="max-w-full rounded bg-slate-100 px-2 py-0.5 text-xs [overflow-wrap:anywhere] dark:bg-[var(--bv-card-subtle)]">#{tag}</span>)}
                  </div>}
                </div>
                <dl className="min-w-0 space-y-2 text-sm">
                  <div><dt className="text-xs text-[var(--bv-text-muted)]">Responsável pela execução</dt>
                    <dd className="font-medium [overflow-wrap:anywhere]">{req.assignee_name || 'Aguardando alocação'}</dd></div>
                  <div><dt className="text-xs text-[var(--bv-text-muted)]">Departamento</dt>
                    <dd className="[overflow-wrap:anywhere]">{dept?.name || 'Geral'}</dd></div>
                  <div className="flex flex-wrap items-center gap-2"><dt className="text-xs text-[var(--bv-text-muted)]">Prioridade</dt>
                    <dd className="rounded border px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: priority.bg, color: priority.text, borderColor: priority.border }}>{PRIORITY_LABELS[req.priority]}</dd></div>
                </dl>
                <div className="min-w-0 space-y-2">
                  <p className="text-xs text-[var(--bv-text-muted)]">Etapa atual</p>
                  <span className="inline-block rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                    style={{ backgroundColor: STATUS_COLORS[req.status], color: ['approved', 'client_approval'].includes(req.status) ? '#111820' : undefined }}>{STATUS_LABELS[req.status]}</span>
                  <p className="break-words text-sm">{getRequestNextAction(req).text}</p>
                  {Number.isFinite(Date.parse(req.deadline)) && <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--bv-text-muted)]">
                    <time dateTime={req.deadline}>Prazo {new Date(req.deadline).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time>
                    <Badge size="sm" dot variant={sla.isOverdue ? 'danger' : sla.status === 'critical' ? 'warning' : 'neutral'}>{sla.label}</Badge>
                  </div>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-[var(--bv-border)]">
                <Button variant="outline" size="sm" icon={<Eye className="h-4 w-4" />} onClick={() => openRequest(req)}>Ver demanda</Button>
                {canManageRequest(req) && <>
                  <Button variant="ghost" size="sm" onClick={() => onEditRequest(req.id)}>Editar</Button>
                  <Button variant="ghost" size="sm" className="text-[var(--bv-danger)]" onClick={() => onDeleteRequest(req.id)}>Excluir</Button>
                </>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
