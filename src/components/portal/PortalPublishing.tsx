import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import type { PortalContent, PortalContentInput, PortalContentKind, PortalContentState } from '../../types/portal';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { PortalError, PortalHeading, PortalLoading, portalField, portalMuted, portalPanel, usePortalData } from './shared';

const stateLabel: Record<PortalContentState, string> = { draft: 'Rascunho', published: 'Publicado', archived: 'Arquivado' };
const kindLabel: Record<PortalContentKind, string> = { campaign: 'Campanha', announcement: 'Comunicado' };

export function PortalPublishing() {
  const result = usePortalData('managed', signal => apiClient.getManagedPublications(signal));
  const [editor, setEditor] = useState<PortalContentKind | PortalContent | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const update = async (item: PortalContent, state: PortalContentState) => {
    if (state === 'archived' && !confirm('Arquivar esta publicação?')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiClient.publishContentState(item.id, state);
      result.retry();
      setMessage(state === 'published' ? 'Publicação disponível no portal.' : 'Visibilidade atualizada.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Falha ao atualizar a publicação.');
    } finally {
      setBusy(false);
    }
  };
  return <div className="space-y-5">
    <PortalHeading title="Campanhas e comunicados">Gerencie as publicações visíveis no portal dos solicitantes.</PortalHeading>
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => setEditor('campaign')} icon={<Plus aria-hidden="true" className="size-4" />}>Nova campanha</Button>
      <Button variant="outline" onClick={() => setEditor('announcement')}>Novo comunicado</Button>
    </div>
    {message && <p role="status" className={portalMuted}>{message}</p>}
    {error && <p role="alert" className="hub-inline-alert">{error}</p>}
    {result.loading && <PortalLoading />}
    {result.error && <PortalError message={result.error} onRetry={result.retry} />}
    {result.data?.items.length === 0 && <p className={portalPanel}>Ainda não há campanhas ou comunicados cadastrados.</p>}
    <div className="grid gap-3 lg:grid-cols-2">{result.data?.items.map(item => <article key={item.id} className={portalPanel}>
      <p className={portalMuted}>{kindLabel[item.kind]} · {item.category} · {stateLabel[item.state]}</p>
      <h3 className="mt-1 break-words text-lg font-bold">{item.title}</h3>
      <p className="mt-2 line-clamp-2 break-words text-sm">{item.description}</p>
      {item.state !== 'archived' && <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} size="sm" variant="outline" onClick={() => setEditor(item)}>Editar</Button>
        <Button disabled={busy} size="sm" onClick={() => void update(item, item.state === 'published' ? 'draft' : 'published')}>
          {item.state === 'published' ? 'Despublicar' : 'Publicar'}
        </Button>
        <Button disabled={busy} size="sm" variant="ghost" onClick={() => void update(item, 'archived')}>Arquivar</Button>
      </div>}
    </article>)}</div>
    {editor && <PublicationEditor editor={editor} onClose={() => setEditor(null)} onSaved={() => {
      setEditor(null); setMessage('Publicação salva.'); result.retry();
    }} />}
  </div>;
}

function PublicationEditor({ editor, onClose, onSaved }: {
  editor: PortalContentKind | PortalContent; onClose: () => void; onSaved: () => void;
}) {
  const existing = typeof editor === 'string' ? undefined : editor;
  const kind = typeof editor === 'string' ? editor : editor.kind;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [savedId, setSavedId] = useState(existing?.id);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const input: PortalContentInput = {
      kind, title: String(data.get('title')), description: String(data.get('description')), category: String(data.get('category')),
      guidance: String(data.get('guidance') ?? ''), starts_on: String(data.get('starts_on') ?? '') || null,
      ends_on: String(data.get('ends_on') ?? '') || null, notify: data.has('notify'), featured: data.has('featured'),
    };
    const cover = data.get('cover');
    if (cover instanceof File && cover.size && (cover.type !== 'image/jpeg' || cover.size > 750_000)) {
      setError('Envie uma capa JPEG de até 750 kB.'); return;
    }
    setBusy(true); setError('');
    try {
      const { item } = await apiClient.savePublication(input, savedId);
      setSavedId(item.id);
      if (cover instanceof File && cover.size) await apiClient.updatePublicationCover(item.id, cover);
      else if (data.has('remove_cover')) await apiClient.updatePublicationCover(item.id, null);
      onSaved();
    }
    catch (error) { setError(error instanceof Error ? error.message : 'Falha ao salvar a publicação.'); }
    finally { setBusy(false); }
  }
  return <Modal isOpen onClose={() => { if (!busy) onClose(); }} title={existing ? 'Editar publicação' : kindLabel[kind]} maxWidth="2xl">
    <form onSubmit={save} className="space-y-3">
      {error && <p role="alert" className="hub-inline-alert">{error}</p>}
      <label className="grid gap-1 text-sm font-semibold">Título<input name="title" required maxLength={160} defaultValue={existing?.title} className={portalField} /></label>
      <label className="grid gap-1 text-sm font-semibold">Categoria<input name="category" required maxLength={80} defaultValue={existing?.category} className={portalField} /></label>
      <label className="grid gap-1 text-sm font-semibold">Descrição<textarea name="description" required rows={4} maxLength={6000} defaultValue={existing?.description} className={portalField} /></label>
      <label className="grid gap-1 text-sm font-semibold">Orientações<textarea name="guidance" rows={3} maxLength={4000} defaultValue={existing?.guidance} className={portalField} /></label>
      {kind === 'campaign' && <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Início<input name="starts_on" type="date" required defaultValue={existing?.starts_on ?? undefined} className={portalField} /></label>
        <label className="grid gap-1 text-sm font-semibold">Encerramento<input name="ends_on" type="date" required defaultValue={existing?.ends_on ?? undefined} className={portalField} /></label>
        <label className="flex items-center gap-2 text-sm"><input name="featured" type="checkbox" defaultChecked={existing?.featured} /> Destacar no Início</label>
        <label className="grid gap-1 text-sm font-semibold">Capa opcional (JPEG até 750 kB)<input name="cover" type="file" accept="image/jpeg" className="max-w-full text-sm" /></label>
        {existing?.has_cover && <label className="flex items-center gap-2 text-sm"><input name="remove_cover" type="checkbox" /> Remover capa atual</label>}
      </div>}
      <label className="flex items-center gap-2 text-sm"><input name="notify" type="checkbox" defaultChecked={existing?.notify} /> Avisar os solicitantes ao publicar</label>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Cancelar</Button><Button type="submit" loading={busy}>Salvar</Button></div>
    </form>
  </Modal>;
}
