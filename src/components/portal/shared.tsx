import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../ui/Button';

export const portalPanel = 'hub-panel rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-4 sm:p-6';
export const portalField = 'hub-field min-h-11 w-full rounded-xl border border-[var(--bv-border)] bg-[var(--bv-surface)] px-3 py-2 text-base sm:text-sm';
export const portalMuted = 'text-sm text-[var(--bv-text-muted)]';

export function PortalHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="space-y-1">
    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
    {children && <p className={portalMuted}>{children}</p>}
  </div>;
}

export function PortalLoading({ label = 'Carregando informações' }: { label?: string }) {
  return <div role="status" aria-label={label} className="hub-skeleton min-h-24"><span /><span /><span /></div>;
}

export function PortalError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div role="alert" className="hub-inline-alert flex flex-wrap items-center justify-between gap-2">
    <span>{message}</span>
    <Button variant="ghost" size="sm" onClick={onRetry}>Tentar novamente</Button>
  </div>;
}

export function usePortalData<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    const controller = new AbortController();
    setState({ key });
    void loadRef.current(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ key, data });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ key, error: error instanceof Error ? error.message : 'Falha ao carregar os dados.' });
    });
    return () => controller.abort();
  }, [key, attempt]);
  const current = state.key === key ? state : { key };
  return { ...current, loading: current.data === undefined && !current.error, retry: () => setAttempt(value => value + 1) };
}

export const portalTimestamp = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
