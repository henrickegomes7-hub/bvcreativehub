import React, { useState } from 'react';
import { editChanges } from '../../utils/requestHistory';
import { Activity, MessageSquare, Paperclip, Pencil, ShieldCheck, UserRound } from 'lucide-react';
import type { CreativeRequest, Department, RequestStatus } from '../../types';
import { APPROVAL_LABELS, STATUS_LABELS } from '../../utils/workflow';

interface TimelineEntry {
  id: string;
  title: string;
  action: string;
  changes?: ReturnType<typeof editChanges>;
  actor?: string | null;
  date: string;
  detail?: string;
}

const actionTitles: Record<string, string> = {
  edit: 'Briefing editado',
  status: 'Etapa alterada',
  assignee: 'Responsável pela execução alterado',
  approver: 'Aprovador alterado',
  approvals: 'Parecer registrado',
  reopen: 'Solicitação reaberta',
  archive: 'Solicitação arquivada',
  file: 'Arquivo adicionado',
};

function statusLabel(value: unknown) {
  return typeof value === 'string' && Object.hasOwn(STATUS_LABELS, value)
    ? STATUS_LABELS[value as RequestStatus]
    : undefined;
}

function describeChange(event: NonNullable<CreativeRequest['history']>[number]) {
  if (event.reason?.trim()) return event.reason;
  const after = event.snapshot?.after as Record<string, unknown> | undefined;
  if (event.action === 'status') {
    const previous = statusLabel(event.snapshot?.status);
    const next = statusLabel(after?.status);
    if (previous && next) return previous + ' → ' + next;
    if (previous) return 'Etapa anterior: ' + previous;
  }
  if (event.action === 'assignee' || event.action === 'approver') {
    const name = after?.[event.action === 'assignee' ? 'assignee_name' : 'approver_name'];
    if (typeof name === 'string' && name) return name;
    if (name === null) return event.action === 'assignee' ? 'Responsável removido' : 'Aprovador removido';
  }
  return undefined;
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

const workflowStages: RequestStatus[] = ['backlog', 'in_progress', 'review', 'client_approval', 'approved'];

export function RequestProgress({ request }: { request: CreativeRequest }) {
  const stagesSeen = new Set<unknown>(['backlog']);
  for (const event of request.history ?? []) {
    if (event.action === 'status' || event.action === 'approvals' || event.action === 'reopen') {
      stagesSeen.add(event.snapshot?.status);
      stagesSeen.add((event.snapshot?.after as { status?: string } | undefined)?.status);
    }
  }
  return <section aria-label="Etapas de produção">
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {workflowStages.map(stage => <li key={stage} aria-current={request.status === stage ? 'step' : undefined}
        className={`rounded-lg border p-2 text-xs ${request.status === stage ? 'portal-icon border-[var(--bv-chart-blue)]' : 'border-[var(--bv-border)]'}`}>
        <strong className="block">{STATUS_LABELS[stage]}</strong>
        <span className="mt-1 block">{request.status === stage ? 'Etapa atual' : stagesSeen.has(stage) ? 'Etapa registrada' : 'Sem registro'}</span>
      </li>)}
    </ol>
  </section>;
}

const icons: Record<string, typeof Activity> = {
  comments: MessageSquare, approvals: ShieldCheck, edit: Pencil, file: Paperclip,
  assignee: UserRound, approver: UserRound,
};

export function RequestTimeline({ request, departments }: { request: CreativeRequest; departments: Department[] }) {
  const [filter, setFilter] = useState('all');
  const entries: TimelineEntry[] = [
    ...(request.history ?? []).filter(event => event.action !== 'approvals' || !request.approvals?.length).map(event => ({
      id: 'event-' + event.id,
      title: Object.hasOwn(actionTitles, event.action) ? actionTitles[event.action] : 'Solicitação atualizada',
      actor: event.actor_name,
      date: event.created_at,
      action: event.action,
      changes: event.action === 'edit' ? editChanges(event.snapshot, departments) : undefined,
      detail: event.action === 'edit' ? undefined : describeChange(event),
    })),
    ...(request.approvals ?? []).map(approval => ({
      id: 'approval-' + approval.id,
      title: APPROVAL_LABELS[approval.decision] ?? 'Parecer registrado',
      action: 'approvals',
      actor: approval.reviewer_name,
      date: approval.created_at,
      detail: approval.feedback,
    })),
    ...(request.comments ?? []).map(comment => ({
      id: 'comment-' + comment.id,
      title: 'Comentário registrado',
      action: 'comments',
      actor: comment.user_name,
      date: comment.created_at,
      detail: comment.content,
    })),
    { id: 'created', action: 'created', title: 'Solicitação enviada', actor: request.requester_name, date: request.created_at },
  ];

  entries.sort((left, right) => (Date.parse(right.date) || 0) - (Date.parse(left.date) || 0));

  const visible = entries.filter(entry => filter === 'all' || (filter === 'workflow'
    ? !['edit', 'approvals', 'comments', 'file'].includes(entry.action) : entry.action === filter));
  return (
    <section aria-label="Histórico da solicitação">
      <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">Histórico da solicitação</h3>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <select aria-label="Filtrar histórico" className="hub-field min-h-11 max-w-full rounded-lg border px-3"
          value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">Todos os eventos</option>
          <option value="edit">Edições do briefing</option>
          <option value="workflow">Etapas e responsáveis</option>
          <option value="approvals">Pareceres</option>
          <option value="comments">Comentários</option>
          <option value="file">Arquivos</option>
        </select>
        <span role="status" className="text-xs">{visible.length ? visible.length + ' de ' + entries.length : 'Nenhum evento nesta categoria.'}</span>
      </div>
      <ol className="ml-3 border-l border-slate-200 dark:border-slate-700">
        {visible.map(entry => {
          const Icon = icons[entry.action] ?? Activity;
          const date = Date.parse(entry.date);
          return (
            <li key={entry.id} className="relative pl-6 pb-4 last:pb-0">
              <span className="absolute top-3 -left-3 grid size-6 place-items-center rounded-full bg-blue-100 text-[#172F62] dark:bg-slate-800 dark:text-blue-300">
                <Icon aria-hidden="true" className="size-3.5" />
              </span>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{entry.title}</h4>
                  {Number.isFinite(date) && (
                    <time dateTime={new Date(date).toISOString()} className="text-xs text-slate-600 dark:text-slate-300">
                      {dateFormat.format(date)}
                    </time>
                  )}
                </div>
                <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{entry.actor || 'Autor não registrado'}</p>
                {entry.changes?.map(change => <div key={change.label} className="mt-3 border-t border-[var(--bv-border)] pt-2 text-sm">
                  <strong>{change.label}</strong>
                  {change.before ? <div className="mt-1 grid gap-2 sm:grid-cols-2">
                    <div className="min-w-0 rounded-lg bg-rose-50 p-2 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100">
                      <span className="block text-xs font-bold">Antes</span>
                      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{change.before}</p>
                    </div>
                    <div className="min-w-0 rounded-lg bg-emerald-50 p-2 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100">
                      <span className="block text-xs font-bold">Depois</span>
                      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{change.after}</p>
                    </div>
                  </div> : <span> · Campo alterado</span>}
                </div>)}
                {entry.detail && <p className="mt-2 break-words whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">{entry.detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
