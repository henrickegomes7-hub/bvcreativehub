import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { STATUS_LABELS } from '../../utils/workflow';
import { portalHash } from '../portal/navigation';

type Matches = Awaited<ReturnType<typeof apiClient.possibleDuplicates>>['matches'];

export function DuplicateWarning({ title }: { title: string }) {
  const [result, setResult] = useState<{ title: string; matches?: Matches }>();
  const query = title.trim();
  useEffect(() => {
    if (query.length < 3 || !/[\p{L}\p{N}]/u.test(query)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { matches } = await apiClient.possibleDuplicates(query, controller.signal);
        if (!controller.signal.aborted) setResult({ title: query, matches });
      } catch {
        if (!controller.signal.aborted) setResult({ title: query });
      }
    }, 600);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  if (result?.title !== query || result.matches?.length === 0) return null;
  if (!result.matches) return <p role="status" className="mt-2 text-xs">Verificação de duplicatas indisponível. Você ainda pode enviar a solicitação.</p>;
  return <aside role="status" className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
    <strong>Possível duplicidade</strong>
    <p>Você já tem solicitações abertas com esse título. Confira em outra aba antes de enviar.</p>
    {result.matches.map(item => <a key={item.id} className="block break-words font-semibold underline" target="_blank"
      rel="noopener noreferrer" href={portalHash('solicitacoes', item.id)}>{item.code} · {item.format} · {STATUS_LABELS[item.status]} ↗</a>)}
  </aside>;
}
