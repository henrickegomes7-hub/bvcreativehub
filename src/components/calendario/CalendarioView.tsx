import React from 'react';
import type { CreativeRequest } from '../../types';
import { STATUS_LABELS } from '../../utils/workflow';

const deadline = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short',
});

export function DeliveryList({ requests, onSelectRequest }: {
  requests: CreativeRequest[];
  onSelectRequest: (id: string) => void;
}) {
  return <ul className="space-y-2">
    {requests.map(request => {
      const campaign = request.campaign_name || request.briefing?.campaign_name;
      return <li key={request.id}>
        <button type="button" onClick={() => onSelectRequest(request.id)}
          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--bv-border)] p-3 text-left text-sm hover:border-[var(--bv-chart-blue)]">
          <span className="min-w-0">
            <strong className="block [overflow-wrap:anywhere]">{request.code} · {request.title}</strong>
            {campaign && <span className="block break-words text-xs text-[var(--bv-text-muted)]">{campaign}</span>}
            <span className="text-xs">{request.archived_at ? 'Arquivada · ' : ''}{STATUS_LABELS[request.status]}</span>
          </span>
          {Number.isFinite(Date.parse(request.deadline)) && <time className="font-semibold tabular-nums" dateTime={request.deadline}>
            {deadline.format(new Date(request.deadline))}
          </time>}
        </button>
      </li>;
    })}
  </ul>;
}
