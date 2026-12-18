import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { STATUS_LABELS } from '../../utils/workflow';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

type Page = Awaited<ReturnType<typeof apiClient.getRequests>>;

export function QuickSearch({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const [text, setText] = useState('');
  const [page, setPage] = useState<Page>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const query = text.trim();
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await apiClient.getRequests({ q: query, archived: 'true', limit: '10' }, controller.signal);
        if (!controller.signal.aborted) setPage(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, query ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, attempt]);

  const items = page?.requests ?? [];
  return <Modal isOpen title="Busca rápida" subtitle="Todas as suas demandas acessíveis, inclusive arquivadas." onClose={onClose}>
    <div className="relative">
      <Search aria-hidden="true" className="absolute left-3 top-3 size-5" />
      <input data-initial-focus type="search" role="combobox" aria-label="Pesquisar demandas"
        aria-controls="quick-results" aria-expanded="true" aria-autocomplete="list"
        aria-activedescendant={items[index] ? 'quick-' + index : undefined}
        placeholder="Código, título ou tag" maxLength={200} value={text}
        className="hub-field min-h-11 w-full rounded-xl border pl-10 pr-3"
        onChange={event => {
          const value = event.target.value;
          if (value.trim() !== query) { setPage(undefined); setFailed(false); setIndex(0); }
          setText(value);
        }}
        onKeyDown={event => {
          if (!items.length || event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') { event.preventDefault(); onOpen(items[index].id); }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          setIndex(next);
          document.getElementById('quick-' + next)?.scrollIntoView({ block: 'nearest' });
        }} />
    </div>
    <div role="status" className="my-3 text-xs text-[var(--bv-text-muted)]">
      {failed ? <>Busca indisponível. <Button variant="ghost" size="sm" onClick={() => {
        setFailed(false); setAttempt(value => value + 1);
      }}>Tentar novamente</Button></> : !page ? 'Buscando…' : !items.length ? 'Nenhuma demanda encontrada.'
        : query ? 'Mostrando ' + items.length + ' de ' + page.total : 'Demandas recentes'}
    </div>
    <ul id="quick-results" role="listbox" aria-label="Resultados" className="max-h-[45dvh] space-y-1 overflow-y-auto">
      {items.map((item, i) => <li id={'quick-' + i} key={item.id} role="option" aria-selected={index === i}
        onClick={() => onOpen(item.id)} onMouseMove={() => setIndex(i)}
        className="cursor-pointer rounded-lg p-3 text-sm aria-selected:bg-blue-50 aria-selected:text-blue-950 dark:aria-selected:bg-blue-950 dark:aria-selected:text-blue-100">
        <span className="block text-xs">{item.code} · {STATUS_LABELS[item.status]}{item.archived_at && ' · Arquivada'}</span>
        <strong className="break-words">{item.title}</strong>
      </li>)}
    </ul>
    <p className="mt-3 text-xs text-[var(--bv-text-muted)]">↑ ↓ para navegar · Enter para abrir · Esc para fechar</p>
  </Modal>;
}
