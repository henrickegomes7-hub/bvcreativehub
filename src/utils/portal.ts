export function validCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function calendarDate(date: Date, timeZone = 'America/Sao_Paulo') {
  const parts = new Intl.DateTimeFormat('pt-BR', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(value => value.type === type)?.value;
  return [part('year'), part('month'), part('day')].join('-');
}

export function monthGrid(month: string) {
  const first = new Date(month + '-01T12:00:00Z');
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const firstDay = first.getUTCDay();
  const count = last.getUTCDate();
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
    days: Array.from({ length: Math.ceil((firstDay + count) / 7) * 7 }, (_, index) => {
      const day = new Date(first);
      day.setUTCDate(index + 1 - firstDay);
      return day.toISOString().slice(0, 10);
    }),
  };
}

export function shiftMonth(month: string, offset: number) {
  const date = new Date(month + '-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export function campaignOnDate(campaign: { starts_on: string | null; ends_on: string | null }, date: string) {
  return Boolean(campaign.starts_on && campaign.ends_on && campaign.starts_on <= date && campaign.ends_on >= date);
}

export function formatCalendarDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(value + 'T12:00:00Z'));
}
