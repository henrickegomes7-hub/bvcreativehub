import React, { useState } from 'react';
import { parseModels, reusableFields, type BriefingModel } from '../../utils/briefing';
import { Button } from '../ui/Button';

interface Props {
  userId: string;
  fields: Record<string, string>;
  onApply: (fields: Record<string, string>) => void;
}

export function BriefingModels({ userId, fields, onApply }: Props) {
  const key = 'bv_briefing_models:' + userId;
  const [models, setModels] = useState(() => {
    try { return parseModels(localStorage.getItem(key)); } catch { return null; }
  });
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  function persist(next: BriefingModel[], notice: string) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setModels(next);
      setName('');
      setMessage(notice);
    } catch {
      setMessage('Não foi possível salvar os modelos neste navegador.');
    }
  }

  function save() {
    const title = name.trim();
    if (!models || !title) return;
    if (!fields.description.trim()) return setMessage('Preencha o objetivo da demanda antes de salvar o modelo.');
    const remaining = models.filter(item => item.name.toLowerCase() !== title.toLowerCase());
    if (remaining.length !== models.length && !confirm('Substituir o modelo “' + title + '”?')) return;
    persist([{ name: title, fields: reusableFields(fields) }, ...remaining], 'Modelo salvo neste navegador.');
  }

  return <details className="request-inset rounded-xl border border-[var(--bv-border)] p-3 text-sm">
    <summary className="cursor-pointer font-semibold">Meus modelos de briefing{models?.length ? ' (' + models.length + ')' : ''}</summary>
    {!models ? <p role="alert">Modelos indisponíveis neste navegador.</p> : <>
      <p className="my-3 text-[var(--bv-text-muted)]">Reutilize formato, objetivo, especificações, conteúdo e tags. Título, contatos, prazo e anexos ficam fora do modelo.</p>
      {models.map(model => <div key={model.name} className="flex flex-wrap items-center gap-2 border-t border-[var(--bv-border)] py-2">
        <span className="min-w-0 flex-1 break-words font-medium">{model.name}</span>
        <Button type="button" size="sm" variant="outline" aria-label={'Aplicar ' + model.name} onClick={() => {
          if (!confirm('Aplicar “' + model.name + '” e substituir o formato e o conteúdo do briefing atual?')) return;
          onApply(model.fields);
          setMessage('Modelo aplicado. Revise os dados antes de enviar.');
        }}>Aplicar</Button>
        <Button type="button" size="sm" variant="ghost" aria-label={'Excluir ' + model.name} onClick={() => {
          if (confirm('Excluir o modelo “' + model.name + '”?')) persist(models.filter(item => item !== model), 'Modelo excluído.');
        }}>Excluir</Button>
      </div>)}
      <div className="flex flex-wrap gap-2">
        <input aria-label="Nome do modelo" maxLength={60} value={name} placeholder="Nome do modelo" className="hub-field min-h-11 min-w-0 flex-auto rounded-lg border px-3"
          onChange={event => setName(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); save(); }
          }} />
        <Button type="button" variant="outline" disabled={!name.trim()} onClick={save}>Salvar como modelo</Button>
      </div>
      {message && <p role="status" className="mt-2">{message}</p>}
    </>}
  </details>;
}
