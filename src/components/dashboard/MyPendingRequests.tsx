import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { PRIORITY_LABELS } from '../../utils/workflow';
import type { CreativeRequest, UserRole } from '../../types';
import { getRequestNextAction, needsProductionAdjustments } from '../../utils/requestNextAction';
import { getRequestSla } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface MyPendingRequestsProps {
  role: UserRole;
  detailOpen: boolean;
  onSelectRequest: (id: string, showApproval: boolean) => void;
}

export function MyPendingRequests({ role, detailOpen, onSelectRequest }: MyPendingRequestsProps) {
  const [category, setCategory] = useState('all');
  const options = [
    ['all', 'Todas'], ['overdue', 'Em atraso'], ['due', 'Próximas 36 h'],
    ...(role === 'admin' ? [['mine', 'Minhas ações'], ['unassigned', 'Sem responsável']] : []),
    ...(role === 'requester' ? [['awaiting', 'Meu parecer']] : role !== 'designer' ? [['review', 'Em aprovação']] : []),
    ...(role !== 'art_director' ? [['adjustments', 'Ajustes']] : []),
  ];
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ requests: CreativeRequest[]; hasMore: boolean; total: number }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (detailOpen) return;
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    let running = false;
    const refresh = () => {
      if (document.hidden || running) return;
      running = true;
      void apiClient.getMyPendingRequests(page, controller.signal, category).then(data => {
        if (controller.signal.aborted) return;
        setError(false);
        if (!data.requests.length && page > 0) setPage(page - 1);
        else setResult(data);
      }).catch(() => {
        if (!controller.signal.aborted) setError(true);
      }).finally(() => {
        running = false;
        if (!controller.signal.aborted) setLoading(false);
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      controller.abort();
    };
  }, [detailOpen, category, page, retry]);

  return (
    <section aria-labelledby="my-pending-heading" className="hub-panel mb-6 rounded-xl border border-slate-300/80 bg-white p-4 shadow-sm dark:border-[#1F3057] dark:bg-[#0E172E] sm:p-5">
      <h2 id="my-pending-heading" className="text-base font-bold text-slate-900 dark:text-white">Central de pendências</h2>
      <p className="mt-1 text-xs text-[var(--bv-text-muted)]">
        {role === 'admin' ? 'Fila da equipe' : role === 'requester' ? 'Suas solicitações em aberto' : 'Ações atribuídas a você'} · Por prazo e prioridade
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {options.map(([key, label]) => <Button key={key} type="button" size="sm" aria-pressed={category === key}
          variant={category === key ? 'primary' : 'outline'} onClick={() => { setPage(0); setCategory(key); }}>{label}</Button>)}
      </div>
      {!loading && !error && result && <p role="status" className="mt-3 text-xs">{result.total} {result.total === 1 ? 'pendência' : 'pendências'}</p>}
      {loading && <p role="status" className="mt-3 text-sm">Carregando pendências…</p>}
      {!loading && error && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm">Não foi possível carregar suas pendências.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setRetry(value => value + 1)}>Tentar novamente</Button>
        </div>
      )}
      {!loading && !error && result && (
        result.requests.length ? (
          <>
            <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
              {result.requests.map(request => {
                const action = getRequestNextAction(request);
                const deadline = new Date(request.deadline);
                const sla = Number.isFinite(deadline.getTime()) ? getRequestSla(request) : null;
                return (
                  <li key={request.id}>
                    <button type="button" onClick={() => onSelectRequest(request.id, role === 'requester' ? request.status === 'client_approval' && request.current_version > 0 : action.kind === 'review' || needsProductionAdjustments(request))}
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-slate-800">
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold">{request.title} <span className="text-xs font-normal text-slate-600 dark:text-slate-300">{request.code}</span></span>
                        <span className="block text-xs text-slate-600 dark:text-slate-300">{PRIORITY_LABELS[request.priority]} · {action.text}</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-xs">
                        {sla && <time dateTime={deadline.toISOString()}>{deadline.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time>}
                        <Badge size="sm" variant={sla?.isOverdue ? 'danger' : sla?.status === 'critical' ? 'warning' : 'neutral'}>{sla?.label ?? 'Prazo não informado'}</Badge>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {(page > 0 || result.hasMore) && (
              <div className="mt-3 flex items-center justify-end gap-3" aria-label="Páginas de pendências">
                <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Anteriores</Button>
                <span className="text-xs">Página {page + 1}</span>
                <Button type="button" size="sm" variant="outline" disabled={!result.hasMore} onClick={() => setPage(page + 1)}>Próximas</Button>
              </div>
            )}
          </>
        ) : <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Nenhuma pendência nesta seleção.</p>
      )}
    </section>
  );
}
