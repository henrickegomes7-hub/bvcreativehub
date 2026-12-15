import { useEffect, useState } from 'react';
import { ArrowRight, Bell, Check, Search } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import type { NotificationItem, UserProfile } from '../../types';
import type { PortalTheme } from '../../types/portal';
import { APPROVAL_LABELS } from '../../utils/workflow';
import { Button } from '../ui/Button';
import { ProfileAvatar } from '../layout/ProfilePhoto';
import type { PortalTab } from './navigation';
import { PortalError, PortalHeading, PortalLoading, portalField, portalMuted, portalPanel, portalTimestamp, usePortalData } from './shared';

const topics: { category: string; title: string; text: string; tab?: PortalTab }[] = [
  { category: 'Primeiros passos', title: 'Como criar uma solicitação?', text: 'Escolha o formato do material, descreva o objetivo e indique a data desejada. Revise o briefing antes de enviar. A solicitação será registrada para triagem.', tab: 'nova' },
  { category: 'Briefing', title: 'O que incluir no briefing?', text: 'Informe onde e como o material será usado, para quem ele é destinado e qual mensagem deve transmitir. Inclua textos obrigatórios, referências e, para itens impressos, as dimensões.', tab: 'nova' },
  { category: 'Acompanhamento', title: 'Como acompanhar ou comentar uma demanda?', text: 'Em Minhas Solicitações, abra a demanda pelo título ou pelo código. Consulte o histórico para ver as mudanças de etapa e use a aba de comentários para responder à equipe.', tab: 'solicitacoes' },
  { category: 'Aprovações', title: 'Como aprovar ou pedir alterações?', text: 'Abra a versão pendente em Aprovações e confira o material vinculado. Se precisar de ajustes, diga o que deve mudar. Quando a equipe enviar outra versão, ela aparecerá como pendente.', tab: 'aprovacoes' },
  { category: 'Planejamento', title: 'Como planejar um material para uma campanha?', text: 'Consulte o Calendário de Campanhas, abra os detalhes e escolha Solicitar material para esta campanha. A data informada no briefing é a data desejada.', tab: 'calendario' },
  { category: 'Conta e acesso', title: 'Como recuperar minha senha?', text: 'Na tela de acesso, escolha a opção de recuperação de senha, informe o e-mail da sua conta e siga as instruções enviadas por e-mail.' },
];

const searchable = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function PortalHelp({ navigate, supportEmail }: { navigate: (tab: PortalTab) => void; supportEmail?: string }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const terms = searchable(query).trim().split(/\s+/);
  const filtered = topics.filter(topic => (!category || topic.category === category) &&
    terms.every(term => searchable([topic.category, topic.title, topic.text].join(' ')).includes(term)));
  return <div className="space-y-5">
    <PortalHeading title="Como podemos ajudar?">Encontre orientações sobre briefings, planejamento e aprovações.</PortalHeading>
    <div className={portalPanel}>
      <label className="relative block"><span className="sr-only">Pesquisar na Central de Ajuda</span>
        <Search aria-hidden="true" className="absolute top-3.5 left-3 size-4 text-[var(--bv-text-muted)]" />
        <input type="search" className={portalField + ' pl-9!'} placeholder="Pesquisar uma orientação" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2" aria-label="Categorias de ajuda">
        {['', ...topics.map(topic => topic.category)].map(value => <Button key={value} size="sm"
          variant={value === category ? 'primary' : 'outline'} aria-pressed={value === category} onClick={() => setCategory(value)}>
          {value || 'Todas'}
        </Button>)}
      </div>
    </div>
    <section aria-label="Orientações" className="grid items-start gap-3 lg:grid-cols-2">
      {!filtered.length && <p className={portalPanel} role="status">Nenhuma orientação encontrada. Tente outro termo ou limpe a categoria.</p>}
      {filtered.map(topic => <details key={topic.title} className={portalPanel}>
        <summary className="min-h-8 cursor-pointer font-semibold">{topic.title}</summary>
        <p className="mt-3 text-sm leading-relaxed">{topic.text}</p>
        {topic.tab && <Button className="mt-2" size="sm" variant="ghost" onClick={() => navigate(topic.tab!)}>
          Abrir funcionalidade <ArrowRight aria-hidden="true" className="ml-1 size-4" />
        </Button>}
      </details>)}
    </section>
    {supportEmail && <section className={portalPanel}>
      <h3 className="font-bold">Contato</h3>
      <a className="mt-2 inline-block break-all text-sm text-[var(--bv-chart-blue)] underline" href={'mailto:' + supportEmail}>{supportEmail}</a>
    </section>}
  </div>;
}

export function PortalProfile({ user, theme, onThemeChange, onPhoto, push }: {
  user: UserProfile; theme: PortalTheme; onThemeChange: (theme: PortalTheme) => void; onPhoto: () => void;
  push: { supported: boolean; enabled: boolean; loading: boolean; toggle: () => void };
}) {
  const preferences = usePortalData(user.id, signal => apiClient.getPortalPreferences(signal));
  const [value, setValue] = useState(theme);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setValue(theme); }, [theme]);
  async function save() {
    if (saving) return;
    setSaving(true); setMessage(''); setError('');
    try {
      const result = await apiClient.savePortalTheme(value);
      onThemeChange(result.theme);
      setMessage('Preferência salva na sua conta.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Não foi possível salvar a preferência.');
    } finally { setSaving(false); }
  }
  return <div className="space-y-5">
    <PortalHeading title="Minha conta">Consulte seus dados e personalize o portal.</PortalHeading>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={portalPanel} aria-label="Dados da conta">
        <div className="flex items-center gap-3">
          <div className="size-12 shrink-0"><ProfileAvatar name={user.name} url={user.avatar_url} /></div>
          <div className="min-w-0"><h3 className="break-words font-bold">{user.name}</h3><p className={portalMuted}>{user.title}</p></div>
        </div>
        <dl className="mt-4"><dt className={portalMuted}>E-mail da conta</dt><dd className="break-all text-sm font-semibold">{user.email}</dd></dl>
        <Button className="mt-4" variant="outline" size="sm" onClick={onPhoto}>Editar foto</Button>
      </section>
      <section className={portalPanel} aria-labelledby="portal-preferences">
        <h3 id="portal-preferences" className="mb-4 font-bold">Preferências</h3>
        {preferences.loading && <PortalLoading />}
        {preferences.error && <PortalError message={preferences.error} onRetry={preferences.retry} />}
        {preferences.data && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(); }}>
          <label className="grid gap-1 text-sm font-semibold">Tema
            <select className={portalField} value={value} onChange={event => setValue(event.target.value === 'light' ? 'light' : 'dark')}>
              <option value="light">Claro</option><option value="dark">Escuro</option>
            </select>
          </label>
          {error && <p role="alert" className="hub-inline-alert">{error}</p>}
          {message && <p role="status" className={portalMuted}>{message}</p>}
          <Button type="submit" loading={saving}>Salvar preferência</Button>
        </form>}
        {push.supported && <div className="mt-4 border-t border-[var(--bv-border)] pt-4">
          <Button variant="outline" aria-pressed={push.enabled} loading={push.loading} onClick={push.toggle}
            icon={<Bell aria-hidden="true" className="size-4" />}>
            {push.enabled ? 'Desativar avisos neste dispositivo' : 'Ativar avisos neste dispositivo'}
          </Button>
        </div>}
      </section>
    </div>
  </div>;
}

export function PortalNotifications({ items, unreadCount, error, loading, retry, hasMore, loadMore, mark, markAll, open }: {
  items: NotificationItem[]; unreadCount: number; error: string; loading: boolean; retry: () => void; hasMore: boolean;
  loadMore: () => void; mark: (id: string) => void; markAll: () => void; open: (item: NotificationItem) => void;
}) {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const visible = unreadOnly ? items.filter(item => !item.read) : items;
  const groups = new Map<string, NotificationItem[]>();
  for (const item of visible) {
    const date = new Date(item.created_at).toLocaleDateString('pt-BR', { dateStyle: 'full' });
    const entries = groups.get(date) ?? [];
    entries.push(item);
    groups.set(date, entries);
  }
  return <div className="space-y-4">
    <PortalHeading title="Atualizações do seu portal">Acompanhe movimentações das suas demandas e avisos do Departamento Criativo.</PortalHeading>
    <div className="flex flex-wrap gap-2">
      <Button variant={unreadOnly ? 'outline' : 'primary'} size="sm" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>Todas</Button>
      <Button variant={unreadOnly ? 'primary' : 'outline'} size="sm" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Não lidas</Button>
      <Button variant="ghost" size="sm" disabled={!unreadCount} onClick={markAll}>Marcar todas como lidas</Button>
    </div>
    {error && <PortalError message={error} onRetry={retry} />}
    {loading && !items.length && <PortalLoading />}
    {!visible.length && !loading && !error && <p className={portalPanel}>{unreadOnly ? 'Nenhuma notificação não lida nesta lista.' : 'Nenhuma notificação recebida.'}</p>}
    {[...groups].map(([date, entries]) => <section className={portalPanel} key={date}>
      <h3 className="mb-2 text-xs font-semibold capitalize text-[var(--bv-text-muted)]">{date}</h3>
      <ul className="divide-y divide-[var(--bv-border-subtle)]">{entries.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <button type="button" onClick={() => open(item)} className="min-h-11 min-w-0 flex-1 rounded-lg py-1 pr-1 text-left hover:text-[var(--bv-chart-blue)]">
          <span className="block text-sm font-bold">{item.title}{!item.read && <span className="portal-icon ml-2 rounded-full px-2 py-0.5 text-[10px]">Nova</span>}</span>
          <span className="block break-words text-xs text-[var(--bv-text-muted)]">{item.message}</span>
        </button>
        {!item.read && <Button size="sm" variant="ghost" onClick={() => mark(item.id)} aria-label={'Marcar como lida: ' + item.title}><Check aria-hidden="true" className="size-4" /></Button>}
      </li>)}</ul>
    </section>)}
    {hasMore && <Button variant="outline" loading={loading} onClick={loadMore}>Carregar notificações anteriores</Button>}
  </div>;
}

const approvalModes = { pending: 'Pendentes', approved: 'Aprovadas', changes_requested: 'Alterações solicitadas', history: 'Histórico' } as const;

export function PortalApprovals({ onOpen, revision }: { onOpen: (id: string) => void; revision: number }) {
  const [mode, setMode] = useState<keyof typeof approvalModes>('pending');
  const [page, setPage] = useState(0);
  const result = usePortalData(mode + ':' + page + ':' + revision, signal => apiClient.getPortalApprovals(mode, page, signal));
  return <div className="space-y-4">
    <PortalHeading title="Revisão de materiais">Abra uma versão enviada pela equipe para registrar seu parecer.</PortalHeading>
    <div className="flex flex-wrap gap-2">
      {Object.entries(approvalModes).map(([key, label]) => <Button key={key} size="sm" variant={key === mode ? 'primary' : 'outline'}
        aria-pressed={key === mode} onClick={() => { setMode(key as typeof mode); setPage(0); }}>{label}</Button>)}
    </div>
    {result.loading && <PortalLoading />}
    {result.error && <PortalError message={result.error} onRetry={result.retry} />}
    {result.data?.items.length === 0 && <p className={portalPanel}>Nenhum material nesta etapa.</p>}
    <div className="grid gap-3 lg:grid-cols-2">{result.data?.items.map((item, index) => <article key={item.request_id + ':' + item.date + ':' + index} className={portalPanel}>
      <p className={portalMuted}>{item.code} · {item.version ? 'Versão ' + item.version : 'Registro anterior ao versionamento'}</p>
      <h3 className="mt-1 break-words font-bold">{item.title}</h3>
      <p className="mt-1 text-xs text-[var(--bv-text-muted)]">{item.decision === 'pending' ? 'Aguardando seu parecer' : APPROVAL_LABELS[item.decision]} · {portalTimestamp.format(new Date(item.date))}</p>
      {item.file_name && <p className="mt-2 break-words text-sm font-semibold">{item.file_name}</p>}
      {item.feedback && <p className="mt-1 line-clamp-3 break-words text-sm">{item.feedback}</p>}
      <Button className="mt-3" size="sm" variant={item.decision === 'pending' ? 'primary' : 'outline'} onClick={() => onOpen(item.request_id)}>
        {item.decision === 'pending' ? 'Revisar material' : 'Ver histórico'}
      </Button>
    </article>)}</div>
    {(page > 0 || result.data?.hasMore) && <div className="flex gap-2">
      <Button variant="outline" disabled={!page || result.loading} onClick={() => setPage(value => value - 1)}>Anterior</Button>
      <Button variant="outline" disabled={!result.data?.hasMore} onClick={() => setPage(value => value + 1)}>Próxima</Button>
    </div>}
  </div>;
}
