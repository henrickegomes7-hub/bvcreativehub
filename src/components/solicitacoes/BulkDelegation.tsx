import React, { useEffect, useRef, useState } from 'react';
import type { CreativeRequest, UserProfile } from '../../types';
import { apiClient } from '../../services/apiClient';
import { Button } from '../ui/Button';

type Action = 'assignee' | 'approver';
interface Props {
  users: UserProfile[];
  available: CreativeRequest[];
  selected: CreativeRequest[];
  select: (items: CreativeRequest[]) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onDelegated: () => void;
}

export function BulkDelegation({ users, available, selected, select, busy, setBusy, onDelegated }: Props) {
  const [action, setAction] = useState<Action>('assignee');
  const [personId, setPersonId] = useState('');
  const [notice, setNotice] = useState('');
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => operation.current?.abort(), []);
  const eligible = users.filter(user => user.active !== false &&
    (user.role === 'admin' || user.role === (action === 'assignee' ? 'designer' : 'art_director')));
  const person = eligible.find(user => user.id === personId);
  const field = action === 'assignee' ? 'assignee_id' : 'approver_id';
  const changes = selected.filter(item => item[field] !== personId);
  const role = action === 'assignee' ? 'executor' : 'aprovador';

  async function apply() {
    if (!person || !changes.length || operation.current) return;
    const codes = changes.map(item => item.code).join(', ');
    if (!confirm('Definir ' + person.name + ' como ' + role + ' de ' + changes.length +
      ' demanda(s)? Atribuições anteriores serão substituídas.\n\n' + codes)) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    const failed: string[] = [];
    let done = 0;
    for (const item of changes) {
      if (controller.signal.aborted) break;
      setNotice('Atualizando ' + (done + 1) + ' de ' + changes.length + '…');
      try {
        await apiClient.delegate(item.id, action, person.id, item[field] ?? null, controller.signal);
      } catch {
        failed.push(item.code);
      }
      done++;
    }
    if (controller.signal.aborted) return;
    operation.current = null;
    setBusy(false);
    select([]);
    setNotice('Atualizadas: ' + (done - failed.length) + ' de ' + changes.length + '.' +
      (failed.length ? ' Confira e selecione novamente: ' + failed.join(', ') + '.' : ''));
    onDelegated();
  }

  const all = available.length > 0 && selected.length === available.length;
  return <section aria-label="Atribuições em lote" className="hub-panel space-y-3 border border-[var(--bv-border)] bg-[var(--bv-card)] p-4 text-sm">
    <div className="flex flex-wrap items-center gap-3">
      <strong>Atribuições em lote</strong>
      <Button variant="outline" size="sm" disabled={busy || !available.length} onClick={() => {
        setNotice('');
        select(all ? [] : available);
      }}>{all ? 'Limpar seleção' : 'Selecionar abertas visíveis (' + available.length + ')'}</Button>
      {selected.length > 0 && <span>{selected.length} selecionada(s)</span>}
    </div>
    {selected.length > 0 && <fieldset disabled={busy} className="flex min-w-0 flex-wrap gap-2">
      <select aria-label="Função em lote" className="hub-field min-h-11 max-w-full rounded-lg border px-2" value={action}
        onChange={event => { setAction(event.target.value as Action); setPersonId(''); }}>
        <option value="assignee">Definir executor</option>
        <option value="approver">Definir aprovador</option>
      </select>
      <select aria-label="Pessoa responsável" className="hub-field min-h-11 min-w-0 max-w-full flex-auto rounded-lg border px-2" value={personId}
        onChange={event => setPersonId(event.target.value)}>
        <option value="">Selecione o {role}</option>
        {eligible.map(user => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}
      </select>
      <Button loading={busy} disabled={!person || !changes.length} onClick={apply}>Aplicar{person ? ' (' + changes.length + ')' : ''}</Button>
      <Button variant="ghost" disabled={busy} onClick={() => select([])}>Cancelar</Button>
    </fieldset>}
    {busy && <p>Permaneça na fila até o fim. Sair interrompe as atribuições restantes.</p>}
    {notice && <p role="status" className="break-words">{notice}</p>}
  </section>;
}
