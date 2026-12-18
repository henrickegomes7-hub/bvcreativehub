import React from 'react';
import type { CreativeRequest, UserProfile } from '../../types';
import { summarizeWorkload } from '../../utils/workload';
import { STATUS_LABELS } from '../../utils/workflow';
import { getSlaStatus } from '../../utils/sla';

interface Props {
  requests: CreativeRequest[];
  users: UserProfile[];
  onSelect: (id: string) => void;
}

export function WorkloadPanel({ requests, users, onSelect }: Props) {
  const now = new Date();
  const { groups, reviewed, rework } = summarizeWorkload(requests, users, now);
  const peak = groups[0]?.items.length || 1;
  const rate = reviewed ? (rework.length / reviewed).toLocaleString('pt-BR', {
    style: 'percent', maximumFractionDigits: 1,
  }) : '—';

  const rows = (items: CreativeRequest[]) => <ul className="max-h-72 overflow-y-auto">
    {items.map(item => <li key={item.id}>
      <button type="button" onClick={() => onSelect(item.id)}
        className="flex w-full flex-wrap items-center justify-between gap-1 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-white/10">
        <span className="min-w-0 break-words"><strong>{item.code}</strong> · {item.title}</span>
        <span className="text-xs text-[var(--bv-text-muted)]">{STATUS_LABELS[item.status]}
          {item.status !== 'approved' && ' · ' + getSlaStatus(item.deadline, false, now).label}</span>
      </button>
    </li>)}
  </ul>;

  return <div className="grid items-start gap-4 lg:grid-cols-3">
    <section className="hub-panel min-w-0 space-y-3 rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-5 lg:col-span-2">
      <h3 className="font-bold">Carga por responsável</h3>
      <p className="text-xs text-[var(--bv-text-muted)]">Demandas abertas, incluindo as que aguardam aprovação. Expanda para ver os prazos mais próximos primeiro.</p>
      {!groups.length && <p className="text-sm">Nenhuma demanda aberta.</p>}
      {groups.map(group => <details key={group.id} className="border-t border-[var(--bv-border)] pt-2">
        <summary className="cursor-pointer py-1 text-sm">
          <span className="font-semibold break-words">{group.name}</span>
          <span className="ml-2 tabular-nums">{group.items.length} {group.items.length === 1 ? 'aberta' : 'abertas'}</span>
          {group.atRisk > 0 && <span className="ml-2 text-xs font-semibold text-orange-800 dark:text-orange-300">{group.atRisk} em risco ou atraso</span>}
          <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
            <span className="block h-full rounded-full bg-blue-800 dark:bg-blue-400" style={{ width: group.items.length / peak * 100 + '%' }} />
          </span>
        </summary>
        {group.items.length ? rows(group.items) : <p className="py-2 text-xs">Sem demandas abertas neste período.</p>}
      </details>)}
    </section>
    <section className="hub-panel min-w-0 space-y-3 rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-5">
      <h3 className="font-bold">Taxa de retrabalho</h3>
      <p className="text-3xl font-bold tabular-nums">{rate}</p>
      <p className="text-sm">{reviewed
        ? <><strong>{rework.length} de {reviewed}</strong> demandas avaliadas com pelo menos um pedido de ajuste.</>
        : 'Nenhuma demanda avaliada neste período.'}</p>
      <p className="text-xs text-[var(--bv-text-muted)]">Cada demanda conta uma vez, mesmo após vários ajustes. Os dois indicadores excluem arquivadas.</p>
      {rework.length > 0 && <details>
        <summary className="cursor-pointer py-2 text-sm font-semibold text-blue-800 dark:text-blue-300">Ver demandas com ajustes</summary>
        {rows(rework)}
      </details>}
    </section>
  </div>;
}
