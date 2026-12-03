import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import { Button } from './Button';

interface DateTimePickerProps {
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

const pad = (value: number) => String(value).padStart(2, '0');
const dayKey = (date: Date) => formatLocalDateTime(date, 0, 0).slice(0, 10);
const iconButton = 'grid size-10 shrink-0 place-items-center rounded-lg text-[var(--bv-text-muted)] hover:bg-[var(--bv-hover)] hover:text-[var(--bv-text)]';
const timeField = 'rounded-lg border px-2 py-1.5 text-sm font-semibold disabled:opacity-60';

function parseDateTime(value: string): Date | null {
  if (!value) return null;
  const [datePart, timePart = '00:00'] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatLocalDateTime(date: Date, hour: number, minute: number): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:${pad(minute)}`;
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({ value, onChange, error, ...fieldProps }) => {
  const calendarId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const focusPending = useRef(false);
  const [focusedDay, setFocusedDay] = useState('');
  const selectedDate = parseDateTime(value);
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate = selectedDate ?? new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });

  useEffect(() => {
    if (isOpen) return;
    const date = parseDateTime(value);
    if (date) setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }, [value, isOpen]);

  useEffect(() => {
    if (!isOpen || !focusPending.current) return;
    focusPending.current = false;
    calendar.current?.querySelector<HTMLButtonElement>('button[data-day][tabindex="0"]')?.focus();
  }, [isOpen, focusedDay, visibleMonth]);

  const hour = selectedDate?.getHours() ?? 17;
  const minute = selectedDate?.getMinutes() ?? 0;
  const firstDayOffset = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay();
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const daysInPreviousMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 0).getDate();
  const days = Array.from({ length: 42 }, (_, index) => {
    const dayNumber = index - firstDayOffset + 1;
    if (dayNumber < 1) {
      return {
        date: new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, daysInPreviousMonth + dayNumber),
        isCurrentMonth: false,
      };
    }
    if (dayNumber > daysInMonth) {
      return {
        date: new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, dayNumber - daysInMonth),
        isCurrentMonth: false,
      };
    }
    return {
      date: new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), dayNumber),
      isCurrentMonth: true,
    };
  });

  const selectedDateKey = selectedDate ? dayKey(selectedDate) : '';
  const todayKey = dayKey(new Date());
  const focusableDay = [focusedDay, selectedDateKey, todayKey, dayKey(visibleMonth)]
    .find(key => key.slice(0, 7) === dayKey(visibleMonth).slice(0, 7));

  const close = () => {
    setIsOpen(false);
    trigger.current?.focus();
  };

  const show = () => {
    const start = selectedDate ?? new Date();
    setVisibleMonth(new Date(start.getFullYear(), start.getMonth(), 1));
    setFocusedDay(dayKey(start));
    focusPending.current = true;
    setIsOpen(true);
  };

  const handleDayKey = (event: React.KeyboardEvent<HTMLButtonElement>, date: Date) => {
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
      Home: -date.getDay(), End: 6 - date.getDay(),
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
    focusPending.current = true;
    setFocusedDay(dayKey(next));
    if (next.getMonth() !== visibleMonth.getMonth() || next.getFullYear() !== visibleMonth.getFullYear()) {
      setVisibleMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  };

  const updateTime = (nextHour: number, nextMinute: number) => {
    if (selectedDate) onChange(formatLocalDateTime(selectedDate, nextHour, nextMinute));
  };

  const selectDate = (date: Date) => {
    onChange(formatLocalDateTime(date, hour, minute));
    setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setFocusedDay(dayKey(date));
  };

  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(visibleMonth);

  return (
    <div onKeyDown={event => {
      if (!isOpen || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }}>
      <button
        {...fieldProps}
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? calendarId : undefined}
        aria-invalid={fieldProps['aria-invalid'] || Boolean(error)}
        onClick={isOpen ? close : show}
        className="hub-field flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left hover:border-[var(--bv-focus)]"
      >
        <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-[var(--bv-link)]" />
        <span className={`min-w-0 flex-1 text-sm ${selectedDate ? 'text-[var(--bv-text)]' : 'text-[var(--bv-text-muted)]'}`}>
          {selectedDate
            ? selectedDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
            : 'Selecione a data de entrega'}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 border-l border-[var(--bv-border)] pl-3 text-sm font-semibold tabular-nums text-[var(--bv-text-muted)]">
          <Clock3 aria-hidden="true" className="size-3.5" />
          {selectedDate ? `${pad(hour)}:${pad(minute)}` : '17:00'}
        </span>
      </button>

      {error && <p className="mt-1 text-xs text-[var(--bv-danger)]">{error}</p>}

      {isOpen && (
        <div
          id={calendarId}
          ref={calendar}
          role="dialog"
          aria-label="Selecionar prazo de entrega"
          className="hub-popover mt-2 w-full max-w-[24rem] rounded-xl border"
        >
          <div className="flex items-center justify-between border-b border-[var(--bv-border-subtle)] px-2 py-2">
            <button
              type="button"
              onClick={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1))}
              aria-label="Mês anterior"
              className={iconButton}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h3 aria-live="polite" className="text-sm font-bold capitalize">{monthLabel}</h3>
            <button
              type="button"
              onClick={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1))}
              aria-label="Próximo mês"
              className={iconButton}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3">
            <div className="mb-1 grid grid-cols-7">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, index) => (
                <span key={`${day}-${index}`} className="py-2 text-center text-xs font-semibold text-[var(--bv-text-muted)]">
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {days.map(({ date, isCurrentMonth }, index) => {
                const dateKey = dayKey(date);
                const isSelected = dateKey === selectedDateKey;
                const isToday = dateKey === todayKey;
                return (
                  <button
                    key={`${dateKey}-${index}`}
                    type="button"
                    aria-label={date.toLocaleDateString('pt-BR', { dateStyle: 'full' })}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    data-day={dateKey}
                    tabIndex={dateKey === focusableDay ? 0 : -1}
                    onClick={() => selectDate(date)}
                    onKeyDown={event => handleDayKey(event, date)}
                    className={`mx-auto flex h-9 w-full max-w-10 items-center justify-center rounded-lg text-sm transition-colors ${
                      isSelected
                        ? 'bg-[var(--bv-selection)] font-bold text-[var(--bv-selection-text)] ring-1 ring-inset ring-[var(--bv-focus)]'
                        : isToday
                          ? 'font-semibold text-[var(--bv-link)] underline decoration-2 underline-offset-4 hover:bg-[var(--bv-hover)]'
                          : isCurrentMonth
                            ? 'text-[var(--bv-text)] hover:bg-[var(--bv-hover)]'
                            : 'text-[var(--bv-text-muted)] hover:bg-[var(--bv-hover)]'
                    }`}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-[var(--bv-border-subtle)] bg-[var(--bv-card-subtle)] p-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--bv-text-muted)]">Horário</span>
              <select
                aria-label="Hora"
                value={hour}
                onChange={(event) => updateTime(Number(event.target.value), minute)}
                disabled={!selectedDate}
                className={timeField}
              >
                {Array.from({ length: 24 }, (_, item) => (
                  <option key={item} value={item}>{pad(item)}</option>
                ))}
              </select>
              <span aria-hidden="true" className="font-bold text-[var(--bv-text-muted)]">:</span>
              <select
                aria-label="Minuto"
                value={minute}
                onChange={(event) => updateTime(hour, Number(event.target.value))}
                disabled={!selectedDate}
                className={timeField}
              >
                {Array.from({ length: 60 }, (_, item) => (
                  <option key={item} value={item}>{pad(item)}</option>
                ))}
              </select>
            </div>
            <div className="ml-auto flex items-center gap-1">
              <Button type="button" size="sm" variant="ghost" onClick={() => selectDate(new Date())}>
                Hoje
              </Button>
              <Button type="button" size="sm" onClick={close}>
                Concluir
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
