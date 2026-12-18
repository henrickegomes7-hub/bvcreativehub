import React, { useEffect, useState } from 'react';
import { AlarmClock } from 'lucide-react';
import { apiClient } from '../../services/apiClient';

export function DeadlineAlerts({ onOpen }: { onOpen: (filter: 'due' | 'overdue') => void }) {
  const [counts, setCounts] = useState<{ due: number; overdue: number }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function refresh() {
      if (running || document.hidden) return;
      running = true;
      try {
        const next = await apiClient.deadlineAlerts(controller.signal);
        if (!controller.signal.aborted) { setCounts(next); setFailed(false); }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally { running = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [attempt]);

  if (failed) return <p className="hub-inline-alert mb-4" role="status">Alertas de prazo indisponíveis. <button type="button" className="underline" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></p>;
  if (!counts || (!counts.due && !counts.overdue)) return null;
  return <section aria-label="Alertas de prazo" className="hub-panel mb-4 flex flex-wrap items-center gap-2 border border-[var(--bv-border)] bg-[var(--bv-card)] p-3 text-sm">
    <h2 className="mr-auto flex items-center gap-2 font-semibold"><AlarmClock aria-hidden="true" className="size-5" />Prazos de todas as demandas abertas</h2>
    {counts.due > 0 && <button type="button" className="min-h-11 rounded-lg bg-amber-100 px-3 font-semibold text-amber-950 hover:underline" onClick={() => onOpen('due')}>
      {counts.due} {counts.due === 1 ? 'vence' : 'vencem'} nas próximas 36 h
    </button>}
    {counts.overdue > 0 && <button type="button" className="min-h-11 rounded-lg bg-rose-100 px-3 font-semibold text-rose-900 hover:underline" onClick={() => onOpen('overdue')}>
      {counts.overdue} em atraso
    </button>}
  </section>;
}
