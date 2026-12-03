import React from 'react';
import { CalendarDays, CheckCircle2, Clock3, FileText, Plus, ArrowRight, MessageSquare } from 'lucide-react';
import { CreativeRequest, UserProfile } from '../../types';
import { STATUS_COLORS, STATUS_LABELS } from '../../utils/workflow';
import { getSlaStatus } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface CollaboratorDashboardViewProps {
  requests: CreativeRequest[];
  currentUser: UserProfile;
  onSelectRequest: (id: string, showApproval?: boolean) => void;
  onNavigateToRequests: () => void;
  onOpenNewRequest: () => void;
}

export const CollaboratorDashboardView: React.FC<CollaboratorDashboardViewProps> = ({
  requests,
  currentUser,
  onSelectRequest,
  onNavigateToRequests,
  onOpenNewRequest,
}) => {
  const myRequests = requests.filter((request) => request.requester_id === currentUser.id && !request.archived_at);
  const activeRequests = myRequests.filter((request) => request.status !== 'approved');
  const inProgressCount = myRequests.filter((request) =>
    request.status === 'in_progress' || request.status === 'review'
  ).length;
  const awaitingMyReviewCount = myRequests.filter((request) => request.status === 'client_approval').length;
  const completedCount = myRequests.filter((request) => request.status === 'approved').length;

  const upcomingRequests = [...activeRequests]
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
    { label: 'Minhas solicitações', value: myRequests.length, icon: FileText, color: 'var(--bv-link)' },
    { label: 'Em andamento', value: inProgressCount, icon: Clock3, color: 'var(--bv-link)' },
    { label: 'Em aprovação', value: awaitingMyReviewCount, icon: CheckCircle2, color: 'var(--bv-link)' },
    { label: 'Concluídas', value: completedCount, icon: CheckCircle2, color: 'var(--bv-success)' },
  ];

  return (
    <div className="space-y-6">
      <section>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold text-[var(--bv-text)] [overflow-wrap:anywhere]">Olá, {currentUser.name.trim().split(/\s+/)[0]}!</h2>
            <p className="mt-1 text-sm text-[var(--bv-text-muted)]">
              {myRequests.length ? 'Acompanhe suas solicitações e próximos prazos.' : 'Envie um briefing para começar sua primeira solicitação.'}
            </p>
          </div>
          <Button
            type="button"
            variant="accent"
            onClick={onOpenNewRequest}
            className="shrink-0 self-start sm:self-auto"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nova solicitação
          </Button>
        </div>
      </section>

      {requestsWithFeedback.length > 0 && (
        <section aria-labelledby="request-feedback" className="hub-panel rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/60 dark:bg-[var(--bv-surface)]">
          <h3 id="request-feedback" className="flex items-center gap-2 font-semibold text-[var(--bv-text)]">
            <MessageSquare aria-hidden="true" className="size-4 text-amber-700 dark:text-amber-300" /> Ajustes solicitados
          </h3>
          <ul className="mt-2 divide-y divide-[var(--bv-border-subtle)]">
            {requestsWithFeedback.map(request => (
              <li key={request.id}>
                <button type="button" onClick={() => onSelectRequest(request.id, true)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left text-sm hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-[var(--bv-focus)] dark:hover:text-blue-300">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{request.title}</span>
                  <span className="shrink-0 text-xs font-medium">Ver parecer</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {myRequests.length > 0 && <>
      <section aria-label="Resumo das solicitações" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <button
            key={label}
            type="button"
            onClick={onNavigateToRequests}
            className="hub-panel rounded-xl border border-slate-300/80 bg-white p-5 text-left shadow-sm transition-colors hover:border-[#172F62] dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)] dark:hover:border-blue-400"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--bv-text-muted)]">{label}</span>
              <span className="rounded-lg bg-slate-100 p-2 dark:bg-[var(--bv-card-subtle)]" style={{ color }}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[var(--bv-text)]">{value}</p>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden hub-panel rounded-xl border border-slate-300/80 bg-white shadow-sm dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--bv-border-subtle)] px-5 py-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--bv-text)]">Próximos prazos</h3>
              <p className="mt-1 text-xs text-[var(--bv-text-muted)]">Solicitações ainda não concluídas</p>
            </div>
            <CalendarDays className="h-4 w-4 text-[var(--bv-link)]" />
          </div>
          {upcomingRequests.length ? (
            <div className="divide-y divide-[var(--bv-border-subtle)]">
              {upcomingRequests.map((request) => {
                const sla = getSlaStatus(request.deadline);
                return (
                  <button
                    key={request.id}
                    type="button"
                    onClick={() => onSelectRequest(request.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--bv-card-subtle)]"
                  >
                    <span className="min-w-0">
                      <span className="block [overflow-wrap:anywhere] text-sm font-semibold text-[var(--bv-text)]">{request.title}</span>
                      <span className="mt-1 block text-[11px] text-[var(--bv-text-muted)]">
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
            <p className="px-5 py-8 text-center text-xs text-[var(--bv-text-muted)]">
              Você não tem solicitações com prazo pendente.
            </p>
          )}
        </div>

        <div className="overflow-hidden hub-panel rounded-xl border border-slate-300/80 bg-white shadow-sm dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--bv-border-subtle)] px-5 py-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--bv-text)]">Solicitações recentes</h3>
              <p className="mt-1 text-xs text-[var(--bv-text-muted)]">Últimas atualizações do seu espaço</p>
            </div>
            <Button variant="ghost" size="sm" onClick={onNavigateToRequests}>
              Ver todas <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
          {recentRequests.length ? (
            <div className="divide-y divide-[var(--bv-border-subtle)]">
              {recentRequests.map((request) => (
                <button
                  key={request.id}
                  type="button"
                  onClick={() => onSelectRequest(request.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--bv-card-subtle)]"
                >
                  <span className="min-w-0">
                    <span className="block [overflow-wrap:anywhere] text-sm font-semibold text-[var(--bv-text)]">{request.title}</span>
                    <span className="mt-1 block text-[11px] text-[var(--bv-text-muted)]">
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
              <p className="text-xs text-[var(--bv-text-muted)]">Você ainda não criou uma solicitação.</p>
              <Button variant="outline" size="sm" onClick={onOpenNewRequest} className="mt-3">
                Criar solicitação
              </Button>
            </div>
          )}
        </div>
      </section>
      </>}
    </div>
  );
};
