import { FavoriteFilters } from './FavoriteFilters';
import { BulkDelegation } from './BulkDelegation';
import React, { useState } from 'react';
import { CreativeRequest, Department, AssetFormat, UserProfile, UserRole } from '../../types';
import { FORMAT_CATEGORIES, normalizeAssetFormat } from '../../constants/assetFormats';
import { getRequestSla } from '../../utils/sla';
import { getRequestNextAction, needsProductionAdjustments } from '../../utils/requestNextAction';
import { canReview } from '../../utils/requestRules';
import { STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS } from '../../utils/workflow';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Eye, Filter, Layers, X } from 'lucide-react';
import { requestQuery } from '../../utils/requestList';

const attentionLabels: Record<string, string> = {
  due: 'Vencem nas próximas 36 h', overdue: 'Em atraso',
  production: 'Em andamento', approval: 'Aprovações pendentes',
  critical: 'Prazos em risco', unassigned: 'Sem responsável',
};

interface SolicitacoesViewProps {
  filters: Record<string,string>;
  onFiltersChange: (filters: Record<string,string>)=>void;
  requests: CreativeRequest[];
  total: number;
  pending: boolean;
  failed: boolean;
  departments: Department[];
  currentUserId: string;
  currentUserRole: UserRole;
  isAdmin: boolean;
  canCreate: boolean;
  users: UserProfile[];
  onDelegated: () => void;
  onDuplicate: (id: string) => void;
  onSelectRequest: (id: string, showApproval?: boolean) => void;
  onEditRequest: (id: string) => void;
  onDeleteRequest: (id: string) => void;
  onOpenNewRequest: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

const filterLabelClass = 'grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200';
const filterFieldClass = 'hub-field block h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-[#1F3057] dark:bg-[#131F3D] dark:text-slate-100';

export const SolicitacoesView: React.FC<SolicitacoesViewProps> = ({
  filters,
  onFiltersChange,
  requests,
  total,
  pending,
  failed,
  departments,
  currentUserId,
  currentUserRole,
  isAdmin,
  canCreate,
  users, onDelegated, onDuplicate,
  onSelectRequest,
  onEditRequest,
  onDeleteRequest,
  onOpenNewRequest,
  searchQuery,
  onSearchChange,
}) => {
  const [selection, setSelection] = useState<CreativeRequest[]>([]);
  const [delegating, setDelegating] = useState(false);
  const available = isAdmin && !pending && !failed ? requests.filter(item => !item.archived_at && item.status !== 'approved') : [];
  const visibleIds = new Set(available.map(item => item.id));
  const selected = selection.filter(item => visibleIds.has(item.id));
  const checked = new Set(selected.map(item => item.id));
  React.useEffect(() => { setSelection([]); }, [filters, searchQuery]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const query = requestQuery('solicitacoes', filters, searchQuery, currentUserRole === 'requester');
  const active = Object.entries(query);
  const filterCount = active.filter(([key]) => key !== 'q').length;
  const describe = (key: string, value: string) => {
    switch (key) {
      case 'q': return 'Busca: ' + value;
      case 'attention': return attentionLabels[value];
      case 'department_id': return departments.find(item => item.id === value)?.name ?? 'Departamento';
      case 'priority': return 'Prioridade: ' + PRIORITY_LABELS[value as keyof typeof PRIORITY_LABELS];
      case 'status': return STATUS_LABELS[value as keyof typeof STATUS_LABELS];
      case 'archived': return 'Inclui arquivadas';
      case 'sort': return 'Mais antigas primeiro';
      case 'from': return 'Desde ' + new Date(value).toLocaleDateString('pt-BR');
      case 'to': return 'Até ' + new Date(value).toLocaleDateString('pt-BR');
      default: return value;
    }
  };
  const removeFilter = (key: string) => {
    if (key === 'q') return onSearchChange('');
    const next = { ...filters };
    delete next[key];
    onFiltersChange(next);
  };
  const clearAll = () => { onFiltersChange({}); onSearchChange(''); };
  const dateValue = (key: 'from' | 'to') => filters[key] ? new Date(filters[key]).toLocaleDateString('sv-SE') : '';
  const setDate = (key: 'from' | 'to', value: string) => onFiltersChange({
    ...filters, [key]: value ? new Date(value + (key === 'from' ? 'T00:00:00' : 'T23:59:59.999')).toISOString() : '',
  });
  const selectedDept = filters.department_id ?? 'all';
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
      (currentUserRole === 'requester' && request.status === 'client_approval' && request.current_version > 0) ||
      needsProductionAdjustments(request) || (getRequestNextAction(request).kind === 'review' &&
        (isAdmin || (currentUserRole === 'art_director' && canReview({ id: currentUserId, role: currentUserRole }, request))))
    ));

  return (
    <div className="space-y-4">
      <section aria-label="Filtros e ações de solicitações" className="hub-panel space-y-4 rounded-xl border border-slate-300/80 bg-white p-4 shadow-sm dark:border-[#1F3057] dark:bg-[#0E172E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" className="min-h-11 md:hidden"
              icon={<Filter aria-hidden="true" className="size-4" />} aria-expanded={filtersOpen}
              aria-controls="request-filters" onClick={() => setFiltersOpen(open => !open)}>
              Filtros{filterCount > 0 && ` (${filterCount})`}
            </Button>
            <span className="whitespace-nowrap text-sm font-medium text-slate-800 dark:text-slate-200" role="status">
              {pending ? (failed ? 'Fila indisponível' : 'Buscando demandas…') : <>Mostrando <strong>{filteredRequests.length}</strong> de {total}</>}
            </span>
          </div>
          {canCreate && (
            <Button type="button" variant="primary" className="min-h-11 shrink-0 whitespace-nowrap" onClick={onOpenNewRequest}>
              Nova solicitação
            </Button>
          )}
        </div>

        <div id="request-filters" className={`${filtersOpen ? 'grid' : 'hidden'} grid-cols-1 gap-3 border-t border-slate-200 pt-4 dark:border-slate-700 sm:grid-cols-2 md:grid md:grid-cols-3 xl:grid-cols-5`}>
          <label className={filterLabelClass}>Categoria
            <select className={filterFieldClass} value={filters.category ?? ''} onChange={event => onFiltersChange({ ...filters, category: event.target.value })}>
              <option value="">Todas</option>
              {FORMAT_CATEGORIES.map(item => <option key={item.label} value={item.label}>{item.label}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>Ordenar por
            <select className={filterFieldClass} value={filters.sort ?? ''} onChange={event => onFiltersChange({ ...filters, sort: event.target.value })}>
              <option value="">Mais recentes</option><option value="oldest">Mais antigas</option>
            </select>
          </label>
          <label className={filterLabelClass}>
            Departamento
            <select aria-label="Departamento" value={selectedDept} onChange={e => onFiltersChange({...filters, department_id: e.target.value})} className={filterFieldClass}>
              <option value="all">Todos os departamentos</option>
              {departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>
            Status
            <select aria-label="Status" value={selectedStatus} onChange={e => onFiltersChange({...filters, status: e.target.value})} className={filterFieldClass}>
              <option value="all">Todos os status</option>
              {Object.entries(STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>
            Prioridade
            <select aria-label="Prioridade" value={selectedPriority} onChange={e => onFiltersChange({...filters, priority: e.target.value})} className={filterFieldClass}>
              <option value="all">Todas as prioridades</option>
              {Object.entries(PRIORITY_LABELS).map(([priority, label]) => <option key={priority} value={priority}>{label}</option>)}
            </select>
          </label>
          <label className={filterLabelClass}>
            Desde
            <input type="date" max={dateValue('to')} value={dateValue('from')} onChange={e => setDate('from', e.target.value)} className={`m-0! ${filterFieldClass}`} />
          </label>
          <label className={filterLabelClass}>
            Até
            <input type="date" min={dateValue('from')} value={dateValue('to')} onChange={e => setDate('to', e.target.value)} className={`m-0! ${filterFieldClass}`} />
          </label>
          <div className="col-span-full flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
              <input type="checkbox" checked={filters.archived === 'true'}
                onChange={e => onFiltersChange({...filters, archived: e.target.checked ? 'true' : ''})} />
              Incluir arquivadas
            </label>
          </div>
        </div>
        {active.length > 0 && (
          <div role="group" aria-label="Filtros ativos" className="flex flex-wrap items-center gap-2">
            {active.map(([key, value]) => {
              const label = describe(key, value);
              return (
                <button key={key} type="button" aria-label={'Remover filtro: ' + label}
                  className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-blue-50 px-3 text-sm font-medium text-blue-900 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-100 dark:hover:bg-blue-900"
                  onClick={() => removeFilter(key)}>
                  <span className="truncate">{label}</span><X aria-hidden="true" className="size-4 shrink-0" />
                </button>
              );
            })}
            <Button type="button" variant="ghost" size="sm" className="min-h-9" onClick={clearAll}>Limpar tudo</Button>
          </div>
        )}
        <FavoriteFilters key={currentUserId} userId={currentUserId} query={query}
          onApply={(next, search) => { onFiltersChange(next); onSearchChange(search); }} />
      </section>

      {isAdmin && <BulkDelegation users={users} available={available} selected={selected} select={setSelection}
        busy={delegating} setBusy={setDelegating} onDelegated={onDelegated} />}
      <div className="space-y-3">
        {pending || (failed && !filteredRequests.length) ? null : filteredRequests.length === 0 ? (
          <div className="hub-panel rounded-2xl border border-slate-300/80 bg-white px-5 py-10 text-center text-slate-700 shadow-sm dark:text-slate-300 dark:border-[#1F3057] dark:bg-[#0E172E]">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <Layers aria-hidden="true" className="size-6" />
            </div>
            <p className="mt-3 font-bold text-slate-800 dark:text-slate-100">Nenhuma demanda encontrada</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {filterCount > 0 || searchQuery ? 'Limpe os filtros ou tente uma nova busca.' : canCreate ? 'Cadastre uma nova solicitação para iniciar o fluxo.' : 'As novas solicitações aparecerão aqui.'}
            </p>
            {(filterCount > 0 || searchQuery) ? (
              <Button type="button" variant="outline" className="mt-4" onClick={clearAll}>
                Limpar filtros
              </Button>
            ) : canCreate ? (
              <Button type="button" variant="primary" className="mt-4" onClick={onOpenNewRequest}>
                Nova solicitação
              </Button>
            ) : null}
          </div>
        ) : filteredRequests.map((req) => {
          const priority = PRIORITY_COLORS[req.priority];
          const sla = getRequestSla(req);
          const dept = departments.find((d) => d.id === req.department_id);

          return (
            <div
              key={req.id}
              className="w-full hub-panel rounded-xl border border-slate-300/80 bg-white p-4 text-left shadow-sm transition-colors hover:border-[#172F62]/40 dark:border-[#1F3057] dark:bg-[#0E172E]"
            >
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
                    {visibleIds.has(req.id) && <input type="checkbox" className="size-5" aria-label={'Selecionar ' + req.code}
                      disabled={delegating} checked={checked.has(req.id)}
                      onChange={event => setSelection(event.target.checked ? [...selected, req] : selected.filter(item => item.id !== req.id))} />}
                    {req.code}
                  </div>
                  {isAdmin && (
                    <p className="mt-1 text-sm text-slate-800 [overflow-wrap:anywhere] dark:text-slate-200">
                      Solicitante: <strong className="font-semibold">{req.requester_name?.trim() || 'Nome não informado'}</strong>
                    </p>
                  )}
                  <h3 className="mt-1 text-base font-bold leading-snug">
                    <button type="button" onClick={() => openRequest(req)} className="max-w-full text-left [overflow-wrap:anywhere] hover:underline">{req.title}</button>
                  </h3>
                  <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">{getFormatLabel(req.format)}</p>
                  {req.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">
                    {req.tags.slice(0, 2).map((tag, index) => <span key={index} className="max-w-full rounded bg-slate-100 px-2 py-0.5 text-xs [overflow-wrap:anywhere] dark:bg-[#131F3D]">#{tag}</span>)}
                  </div>}
                </div>
                <dl className="min-w-0 space-y-2 text-sm">
                  <div><dt className="text-xs font-medium text-slate-800 dark:text-slate-200">Responsável pela execução</dt>
                    <dd className="break-words font-medium">{req.assignee_name || 'Aguardando alocação'}</dd></div>
                  <div><dt className="text-xs font-medium text-slate-800 dark:text-slate-200">Departamento</dt>
                    <dd className="break-words">{dept?.name || 'Geral'}</dd></div>
                  <div className="flex flex-wrap items-center gap-2"><dt className="text-xs font-medium text-slate-800 dark:text-slate-200">Prioridade</dt>
                    <dd className="rounded border px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: priority.bg, color: priority.text, borderColor: priority.border }}>{PRIORITY_LABELS[req.priority]}</dd></div>
                </dl>
                <div className="min-w-0 space-y-2">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">Etapa atual</p>
                  <span className="inline-block rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                    style={{ backgroundColor: STATUS_COLORS[req.status], color: ['approved', 'client_approval'].includes(req.status) ? '#111820' : undefined }}>{STATUS_LABELS[req.status]}</span>
                  <p className="break-words text-sm">{getRequestNextAction(req).text}</p>
                  {currentUserRole === 'requester' && <div className="space-y-1 text-xs text-[var(--bv-text-muted)]">
                    <p>Criada em <time dateTime={req.created_at}>{new Date(req.created_at).toLocaleDateString('pt-BR')}</time></p>
                    <p>Atualizada em <time dateTime={req.updated_at}>{new Date(req.updated_at).toLocaleDateString('pt-BR')}</time></p>
                    {req.status === 'client_approval' && req.current_version > 0 && <Badge size="sm" variant="warning">Seu parecer está pendente</Badge>}
                  </div>}
                  {Number.isFinite(Date.parse(req.deadline)) && <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                    <time dateTime={req.deadline}>Prazo {new Date(req.deadline).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time>
                    <Badge size="sm" dot variant={sla.isOverdue ? 'danger' : sla.status === 'critical' ? 'warning' : 'neutral'}>{sla.label}</Badge>
                  </div>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <Button variant="outline" size="sm" icon={<Eye className="h-4 w-4" />} onClick={() => openRequest(req)}>Ver demanda</Button>
                {canCreate && req.requester_id === currentUserId && <Button variant="outline" size="sm"
                  onClick={() => onDuplicate(req.id)}>Duplicar</Button>}
                {canManageRequest(req) && <>
                  <Button variant="ghost" size="sm" onClick={() => onEditRequest(req.id)}>Editar</Button>
                  <Button variant="ghost" size="sm" onClick={() => onDeleteRequest(req.id)}>Excluir</Button>
                </>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
