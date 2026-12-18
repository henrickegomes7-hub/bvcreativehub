import React, { useState } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';

type Section = { id: string; label: string; content: React.ReactNode };
type Preference = { id: string; hidden: boolean };

export function restoreSections(ids: string[], raw: string | null): Preference[] {
  const remaining = new Set(ids);
  const result: Preference[] = [];
  try {
    const saved = JSON.parse(raw ?? '[]');
    if (Array.isArray(saved)) {
      for (const item of saved) {
        if (remaining.delete(item?.id)) result.push({ id: item.id, hidden: item.hidden === true });
      }
    }
  } catch { /* Fall back to the default order. */ }
  for (const id of remaining) result.push({ id, hidden: false });
  if (result.every(item => item.hidden)) return ids.map(id => ({ id, hidden: false }));
  return result;
}

export function DashboardSections({ account, sections }: { account: string; sections: Section[] }) {
  const key = 'bv_dashboard:' + account;
  const ids = sections.map(section => section.id);
  const byId = new Map(sections.map(section => [section.id, section]));
  const [layout, setLayout] = useState(() => {
    try { return restoreSections(ids, localStorage.getItem(key)); }
    catch { return restoreSections(ids, null); }
  });
  const [notice, setNotice] = useState('');
  const visible = layout.filter(item => !item.hidden);
  function save(next: Preference[]) {
    setLayout(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setNotice('Preferências salvas neste navegador.');
    } catch { setNotice('Preferências aplicadas apenas nesta tela. Armazenamento indisponível.'); }
  }
  function move(index: number, delta: number) {
    const next = [...layout];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    save(next);
  }

  return <>
    <details className="hub-panel rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card)] px-4 py-2 text-sm">
      <summary className="cursor-pointer py-2 font-semibold">
        <SlidersHorizontal aria-hidden="true" className="mr-2 inline size-4" />Personalizar painel
        <span className="ml-2 font-normal text-[var(--bv-text-muted)]">{visible.length} de {layout.length} seções</span>
      </summary>
      <p className="mb-2 text-xs text-[var(--bv-text-muted)]">Escolha o que exibir e use as setas para mudar a ordem. Mantenha pelo menos uma seção visível.</p>
      {layout.map(({ id, hidden }, index) => {
        const label = byId.get(id)?.label;
        return <div key={id} className="flex items-center gap-1 border-t border-[var(--bv-border)] py-1">
          <label className="flex min-h-10 flex-1 items-center gap-2">
            <input type="checkbox" className="size-4 shrink-0" checked={!hidden} disabled={!hidden && visible.length === 1}
              onChange={() => save(layout.map(item => item.id === id ? { id, hidden: !hidden } : item))} />
            {label}
          </label>
          {[-1, 1].map(delta => <button type="button" key={delta} className="grid size-10 place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-white/10"
            disabled={!layout[index + delta]} aria-label={(delta < 0 ? 'Subir ' : 'Descer ') + label} onClick={() => move(index, delta)}>
            {delta < 0 ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
          </button>)}
        </div>;
      })}
      <div className="flex flex-wrap items-center gap-3 py-2">
        <button type="button" className="font-semibold underline" onClick={() => save(restoreSections(ids, null))}>Restaurar padrão</button>
        <span role="status" className="text-xs">{notice}</span>
      </div>
    </details>
    {visible.map(item => <React.Fragment key={item.id}>{byId.get(item.id)?.content}</React.Fragment>)}
  </>;
}
