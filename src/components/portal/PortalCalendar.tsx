import type { CreativeRequest } from '../../types';
import { DeliveryList } from '../calendario/CalendarioView';
import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import type { PortalContent } from '../../types/portal';
import { groupDeliveries, belongsToCampaign, calendarDate, campaignOnDate, formatCalendarDate, monthGrid, shiftMonth } from '../../utils/portal';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { PortalError, PortalHeading, PortalLoading, portalMuted, portalPanel, usePortalData } from './shared';

const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function PortalCalendar({ month, setMonth, onOpen, requests, onSelectRequest, pending, failed }: {
  month: string;
  setMonth: (month: string) => void;
  onOpen?: (id: string) => void;
  requests: CreativeRequest[];
  onSelectRequest: (id: string) => void;
  pending: boolean;
  failed: boolean;
}) {
  const [publication, setPublication] = useState<string>();
  const deliveries = useMemo(() => groupDeliveries(requests), [requests]);
  const today = calendarDate(new Date());
  const [mode, setMode] = useState<'month' | 'list'>(() => matchMedia('(max-width: 640px)').matches ? 'list' : 'month');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const grid = monthGrid(month);
  const range = mode === 'month' ? { from: grid.days[0], to: grid.days.at(-1)! } : { from: grid.start, to: grid.end };
  const result = usePortalData(month + mode, signal => apiClient.getPortalContent('campaign', range, signal));
  const items = result.data?.items ?? [];
  const changeMonth = (value: string) => { setMonth(value); setSelectedDay(null); };
  const day = mode === 'month' ? selectedDay : null;
  const displayItems = items.filter(item => day ? campaignOnDate(item, day)
    : item.starts_on && item.ends_on && item.starts_on <= grid.end && item.ends_on >= grid.start);
  const visibleDeliveries = day ? deliveries.get(day) ?? []
    : grid.days.filter(date => date.startsWith(month)).flatMap(date => deliveries.get(date) ?? []);

  return <div className="space-y-5">
    <PortalHeading title="Calendário editorial">Campanhas publicadas e prazos das suas demandas no horário de Brasília.</PortalHeading>
    <section className={portalPanel} aria-label="Calendário de campanhas">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="ghost" onClick={() => changeMonth(shiftMonth(month, -1))} aria-label="Mês anterior"><ChevronLeft aria-hidden="true" className="size-5"/></Button>
          <h3 className="text-base font-bold capitalize sm:text-lg" aria-live="polite">{monthFormatter.format(new Date(month + '-01T12:00:00Z'))}</h3>
          <Button variant="ghost" onClick={() => changeMonth(shiftMonth(month, 1))} aria-label="Próximo mês"><ChevronRight aria-hidden="true" className="size-5"/></Button>
          <Button variant="outline" size="sm" onClick={() => { changeMonth(today.slice(0, 7)); setSelectedDay(today); }}>Hoje</Button>
        </div>
        <div className="flex gap-1" aria-label="Modo de visualização">
          <Button variant={mode === 'month' ? 'primary' : 'ghost'} size="sm" aria-pressed={mode === 'month'} onClick={() => setMode('month')}>Mês</Button>
          <Button variant={mode === 'list' ? 'primary' : 'ghost'} size="sm" aria-pressed={mode === 'list'} onClick={() => setMode('list')}>Lista</Button>
        </div>
      </div>
      {result.loading && <PortalLoading label="Carregando campanhas do período" />}
      {result.error && <PortalError message={result.error} onRetry={result.retry} />}
      {mode === 'month' && <div className="grid grid-cols-7 gap-1">
        {dayNames.map(day => <span key={day} className="py-1 text-center text-[10px] font-semibold text-[var(--bv-text-muted)] sm:text-xs">{day}</span>)}
        {grid.days.map(date => {
          const dayItems = items.filter(item => campaignOnDate(item, date));
          const scheduled = deliveries.get(date) ?? [];
          return <button type="button" key={date}
            aria-pressed={selectedDay === date} aria-current={date === today ? 'date' : undefined}
            onClick={() => setSelectedDay(selectedDay === date ? null : date)}
            className={`min-h-12 min-w-0 rounded-lg border p-1 text-left text-xs hover:border-[var(--bv-chart-blue)] sm:min-h-20 sm:p-2 ${
              selectedDay === date || date === today ? 'border-[var(--bv-chart-blue)] bg-[var(--bv-card-subtle)]' : 'border-[var(--bv-border-subtle)]'
            } ${date.startsWith(month) ? '' : 'text-[var(--bv-text-muted)]'}`}>
            <span className="block font-semibold">{Number(date.slice(-2))}
              <span className="sr-only">{' de ' + monthFormatter.format(new Date(date + 'T12:00:00Z'))}</span>
            </span>
            {dayItems.length > 0 && <span className="portal-icon mt-1 block truncate rounded px-1 py-0.5 text-[10px] font-semibold">
              <span className="sm:hidden">{dayItems.length}<span className="sr-only">{dayItems.length === 1 ? ' campanha' : ' campanhas'}</span></span>
              <span className="hidden sm:inline">{dayItems.length === 1 ? dayItems[0].title : dayItems.length + ' campanhas'}</span>
            </span>}
            {scheduled.length > 0 && <span className="mt-1 block truncate rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-semibold text-emerald-950 dark:bg-emerald-950 dark:text-emerald-200">
              {scheduled.length}<span className="sr-only sm:not-sr-only">{scheduled.length === 1 ? ' entrega' : ' entregas'}</span>
            </span>}
          </button>;
        })}
      </div>}
    </section>
    <section className={portalPanel}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">{day ? 'Entregas em ' + formatCalendarDate(day) : 'Entregas do mês'}{!pending && !failed && ' (' + visibleDeliveries.length + ')'}</h3>
        {day && <Button variant="ghost" size="sm" onClick={() => setSelectedDay(null)}>Limpar dia</Button>}
      </div>
      {pending ? <PortalLoading label="Carregando entregas" /> : failed ? <p role="alert">Entregas indisponíveis.</p>
        : visibleDeliveries.length ? <DeliveryList requests={visibleDeliveries} onSelectRequest={onSelectRequest} />
        : <p className={portalMuted}>Nenhuma entrega prevista neste período.</p>}
    </section>
    {publication && <PublicationDetail id={publication} onClose={() => setPublication(undefined)} />}
    {result.data && <section className={portalPanel}>
      <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-bold">
        {selectedDay && mode === 'month' ? 'Campanhas em ' + formatCalendarDate(selectedDay) : 'Campanhas do período'}
      </h3></div>
      {!displayItems.length && <p className={portalMuted}>Nenhuma campanha publicada para este período.</p>}
      <ul className="space-y-2">{displayItems.map(item => {
        const linked = requests.filter(request => belongsToCampaign(request, item))
          .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
        return <li key={item.id}>
        <button type="button" onClick={() => onOpen ? onOpen(item.id) : setPublication(item.id)} className="w-full rounded-xl border border-[var(--bv-border)] p-3 text-left hover:border-[var(--bv-chart-blue)]">
          <span className="block break-words font-bold">{item.title}</span>
          <span className="mt-1 block text-xs text-[var(--bv-text-muted)]">{item.category} · {formatCalendarDate(item.starts_on!)} a {formatCalendarDate(item.ends_on!)}</span>
        </button>
        {linked.length > 0 && <details className="ml-3 border-l border-[var(--bv-border)] pl-3">
          <summary className="cursor-pointer py-3 text-sm font-semibold">Demandas vinculadas ({linked.length})</summary>
          <DeliveryList requests={linked} onSelectRequest={onSelectRequest} />
        </details>}
      </li>; })}</ul>
    </section>}
  </div>;
}

export function PublicationDetail({ id, onClose, onCreateRequest }: {
  id: string; onClose: () => void; onCreateRequest?: (campaign: PortalContent) => void;
}) {
  const result = usePortalData(id, signal => apiClient.getPortalPublication(id, signal));
  const item = result.data?.item;
  return <Modal isOpen onClose={onClose} title={item?.title ?? 'Publicação'} maxWidth="2xl">
    {result.loading && <PortalLoading />}
    {result.error && <PortalError message={result.error} onRetry={result.retry} />}
    {item && <div className="space-y-4">
      <span className="portal-icon inline-flex rounded-full px-3 py-1 text-xs font-bold">{item.category}</span>
      {item.has_cover && <img src={'/api/portal/content/' + item.id + '/cover'} alt="" className="max-h-72 w-full rounded-xl object-contain" />}
      {item.starts_on && item.ends_on && <p className="flex items-center gap-2 text-sm font-semibold">
        <CalendarDays aria-hidden="true" className="size-4" /> {formatCalendarDate(item.starts_on)} a {formatCalendarDate(item.ends_on)}
      </p>}
      <p className="break-words whitespace-pre-wrap text-sm leading-relaxed">{item.description}</p>
      {item.guidance && <div><h3 className="font-bold">Orientações</h3><p className="mt-1 break-words whitespace-pre-wrap text-sm">{item.guidance}</p></div>}
      {item.kind === 'campaign' && onCreateRequest && <Button onClick={() => onCreateRequest(item)}>Solicitar material para esta campanha</Button>}
    </div>}
  </Modal>;
}
