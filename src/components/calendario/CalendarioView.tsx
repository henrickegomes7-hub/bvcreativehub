import React, { useState } from 'react';
import { CreativeRequest, Department } from '../../types';
import { STATUS_COLORS, STATUS_LABELS } from '../../utils/workflow';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface CalendarioViewProps {
  requests: CreativeRequest[];
  departments: Department[];
  onSelectRequest: (id: string) => void;
}

export const CalendarioView: React.FC<CalendarioViewProps> = ({
  requests,
  onSelectRequest,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const today = new Date();

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const deliveryDays = Array.from({ length: daysInMonth }, (_, index) => ({
    day: index + 1,
    requests: requests.filter((request) => {
      const deadline = new Date(request.deadline);
      return deadline.getDate() === index + 1
        && deadline.getMonth() === currentDate.getMonth()
        && deadline.getFullYear() === currentDate.getFullYear();
    }),
  }));
  const mobileDeliveryDays = deliveryDays.filter(({ requests }) => requests.length > 0);
  const occupiedCells = startOfMonth.getDay() + daysInMonth;
  const trailingDays = (7 - occupiedCells % 7) % 7;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-4 border border-[var(--bv-border)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[var(--bv-selection)] text-[var(--bv-link)] rounded-lg">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--bv-text)] tracking-tight sm:text-base">
              <span className="sm:hidden">Calendário de Entregas</span>
              <span className="hidden sm:inline">Calendário Editorial & Cronograma de Entregas</span>
            </h2>
            <p className="hidden text-xs text-[var(--bv-text-muted)] sm:block">
              Acompanhamento diário das datas de corte e prazos finais do departamento criativo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-[var(--bv-border)] bg-[var(--bv-card-subtle)]">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={handlePrevMonth}
              className="grid size-11 place-items-center rounded-lg text-[var(--bv-link)] hover:bg-[var(--bv-selection)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span aria-live="polite" className="px-3 text-sm font-semibold text-[var(--bv-text)]">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </span>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={handleNextMonth}
              className="grid size-11 place-items-center rounded-lg text-[var(--bv-link)] hover:bg-[var(--bv-selection)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>

      {/* Calendar Grid */}
      <div className="hidden overflow-hidden hub-panel rounded-xl border border-slate-200 bg-white shadow-xs dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)] sm:block">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 border-b border-[var(--bv-border)] bg-[var(--bv-card-subtle)] text-center text-[11px] font-bold text-[var(--bv-text-muted)] uppercase tracking-wider py-2.5">
          <span>Dom</span>
          <span>Seg</span>
          <span>Ter</span>
          <span>Qua</span>
          <span>Qui</span>
          <span>Sex</span>
          <span>Sáb</span>
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 gap-px bg-[var(--bv-border-subtle)]">
          {Array.from({ length: startOfMonth.getDay() }, (_, index) => (
            <div key={index} aria-hidden="true" className="bg-[var(--bv-card-subtle)]" />
          ))}
          {deliveryDays.map(({ day, requests: dayRequests }) => {
            const isToday = today.getDate() === day && today.getMonth() === currentDate.getMonth()
              && today.getFullYear() === currentDate.getFullYear();

            return (
              <div
                key={day}
                className={`flex min-h-[110px] min-w-0 flex-col p-2 ${isToday ? 'bg-[var(--bv-selection)]' : 'bg-[var(--bv-surface)]'}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    aria-current={isToday ? 'date' : undefined}
                    className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                      isToday
                        ? 'bg-[var(--bv-blue)] text-white'
                        : 'text-[var(--bv-text-muted)]'
                    }`}
                  >
                    {day}
                  </span>
                  {dayRequests.length > 0 && (
                    <span className="text-xs font-semibold text-[var(--bv-text-muted)]">
                      {dayRequests.length} {dayRequests.length === 1 ? 'entrega' : 'entregas'}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 space-y-1">
                  {dayRequests.map((req) => (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => onSelectRequest(req.id)}
                      className="w-full rounded-md border border-[var(--bv-border)] bg-[var(--bv-card-subtle)] px-2 py-1 text-left text-xs font-medium hover:bg-[var(--bv-selection)] [overflow-wrap:anywhere]"
                      style={{ borderInlineStart: `3px solid ${STATUS_COLORS[req.status]}` }}
                      aria-label={`${req.code}: ${req.title}, ${STATUS_LABELS[req.status]}`}
                    >
                      <strong className="text-[var(--bv-text-muted)]">{req.code}</strong>
                      <span className="block">{req.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {Array.from({ length: trailingDays }, (_, index) => (
            <div key={index} aria-hidden="true" className="bg-[var(--bv-card-subtle)]" />
          ))}
        </div>
      </div>

      <div className="space-y-3 sm:hidden">
        {mobileDeliveryDays.length === 0 ? (
          <div className="hub-panel rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-xs dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)] dark:text-slate-400">
            Nenhuma entrega prevista para este mês.
          </div>
        ) : mobileDeliveryDays.map(({ day, requests: dayRequests }) => (
          <section
            key={day}
            className="hub-panel rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)]"
          >
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-[var(--bv-text-muted)]">
              {new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </h3>
            <div className="space-y-2">
              {dayRequests.map((request) => (
                <button
                  key={request.id}
                  type="button"
                  onClick={() => onSelectRequest(request.id)}
                  className="w-full rounded-lg border border-[var(--bv-border)] bg-[var(--bv-card-subtle)] p-3 text-left hover:bg-[var(--bv-selection)] [overflow-wrap:anywhere]"
                  style={{ borderInlineStart: `3px solid ${STATUS_COLORS[request.status]}` }}
                >
                  <span className="block text-[10px] font-bold">{request.code}</span>
                  <span className="mt-0.5 block text-xs font-semibold">{request.title}</span>
                  <span className="mt-1 block text-xs text-[var(--bv-text-muted)]">{STATUS_LABELS[request.status]}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
