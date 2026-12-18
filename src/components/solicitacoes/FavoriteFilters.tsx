import React, { useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';

type Query = Record<string, string>;
interface Favorite { name: string; query: Query }
const keys = new Set(['q', 'archived', 'department_id', 'priority', 'status', 'category', 'sort', 'attention', 'from', 'to']);

export function readFavorites(raw: string | null): Favorite[] {
  const stored = JSON.parse(raw ?? '[]');
  if (!Array.isArray(stored)) throw new Error('Favoritos inválidos');
  return stored.map(item => {
    if (typeof item?.name !== 'string' || !item.name.trim() || !item.query || typeof item.query !== 'object') {
      throw new Error('Favorito inválido');
    }
    const query: Query = {};
    for (const [key, value] of Object.entries(item.query)) {
      if (!keys.has(key) || typeof value !== 'string') continue;
      if (['from', 'to'].includes(key) && !Number.isFinite(Date.parse(value))) continue;
      query[key] = value;
    }
    return { name: item.name, query };
  });
}

interface Props {
  userId: string;
  query: Query;
  onApply: (filters: Query, search: string) => void;
}

export function FavoriteFilters({ userId, query, onApply }: Props) {
  const key = 'bv_request_filters:' + userId;
  const [favorites, setFavorites] = useState(() => {
    try { return readFavorites(localStorage.getItem(key)); } catch { return null; }
  });
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  function persist(next: Favorite[], notice: string) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setFavorites(next);
      setMessage(notice);
      setName('');
    } catch { setMessage('Não foi possível salvar os favoritos neste navegador.'); }
  }
  function save() {
    const title = name.trim();
    if (!favorites || !title || !Object.keys(query).length) return;
    const rest = favorites.filter(item => item.name.toLowerCase() !== title.toLowerCase());
    if (rest.length !== favorites.length && !confirm('Substituir o favorito “' + title + '”?')) return;
    persist([{ name: title, query }, ...rest], 'Favorito salvo.');
  }

  return <details className="border-t border-[var(--bv-border)] pt-2 text-sm">
    <summary className="cursor-pointer py-2 font-semibold"><Star aria-hidden="true" className="mr-1 inline size-4" />
      Filtros favoritos{favorites?.length ? ' (' + favorites.length + ')' : ''}</summary>
    {!favorites ? <p>Favoritos indisponíveis neste navegador.</p> : <>
      <div className="flex flex-wrap gap-2">
        {favorites.map(item => <div key={item.name} className="flex max-w-full items-center rounded-xl border border-[var(--bv-border)]">
          <button type="button" className="min-h-10 truncate px-3 font-semibold hover:underline" onClick={() => {
            const { q = '', ...filters } = item.query;
            onApply(filters, q);
            setMessage('Favorito aplicado.');
          }}>{item.name}</button>
          <button type="button" className="p-3 hover:text-rose-600" aria-label={'Excluir favorito ' + item.name}
            onClick={() => {
              if (confirm('Excluir o favorito “' + item.name + '”?')) persist(favorites.filter(other => other !== item), 'Favorito excluído.');
            }}><Trash2 aria-hidden="true" className="size-4" /></button>
        </div>)}
      </div>
      <p className="my-2 text-xs text-[var(--bv-text-muted)]">Selecione filtros ou faça uma busca para salvar a combinação neste navegador.</p>
      {Object.keys(query).length > 0 && <div className="flex flex-wrap gap-2">
        <input className="hub-field min-h-11 min-w-0 flex-auto rounded-lg border px-3" maxLength={48} value={name}
          aria-label="Nome do favorito" placeholder="Nome do favorito" onChange={event => setName(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); save(); } }} />
        <Button type="button" variant="outline" disabled={!name.trim()} onClick={save}>Salvar favorito</Button>
      </div>}
      {message && <p role="status" className="mt-2">{message}</p>}
    </>}
  </details>;
}
