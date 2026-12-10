const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCents(cents: number): string {
  return currencyFormatter.format(cents / 100).replace(/\u00a0/g, ' ');
}

function partsOf(isoDate: string, timeZone: string, options: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat('pt-BR', { timeZone, ...options }).formatToParts(
    new Date(isoDate),
  );
  return (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
}

// "17/01": a data grande da credencial.
export function formatDayMonth(isoDate: string, timeZone = DEFAULT_TIME_ZONE): string {
  const part = partsOf(isoDate, timeZone, { day: '2-digit', month: '2-digit' });
  return `${part('day')}/${part('month')}`;
}

export function formatTime(isoDate: string, timeZone = DEFAULT_TIME_ZONE): string {
  const part = partsOf(isoDate, timeZone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${part('hour')}h${part('minute') === '00' ? '' : part('minute')}`;
}

// "sáb., 17 de jan. · 22h"
export function formatSessionDate(isoDate: string, timeZone = DEFAULT_TIME_ZONE): string {
  const date = new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(isoDate));
  return `${date} · ${formatTime(isoDate, timeZone)}`;
}

export function formatDateTime(isoDate: string, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(isoDate));
}

export function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatPercentFromBasisPoints(basisPoints: number): string {
  return `${(basisPoints / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

function timeZoneOffsetMilliseconds(timestamp: number, timeZone: string): number {
  const part = partsOf(new Date(timestamp).toISOString(), timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const wallClockAsUtc = Date.UTC(
    Number(part('year')),
    Number(part('month')) - 1,
    Number(part('day')),
    Number(part('hour')),
    Number(part('minute')),
    Number(part('second')),
  );
  return wallClockAsUtc - timestamp;
}

function offsetSuffix(offsetMilliseconds: number): string {
  const totalMinutes = Math.round(offsetMilliseconds / 60_000);
  const sign = totalMinutes < 0 ? '-' : '+';
  const absoluteMinutes = Math.abs(totalMinutes);
  const hours = String(Math.floor(absoluteMinutes / 60)).padStart(2, '0');
  const minutes = String(absoluteMinutes % 60).padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
}

// "2027-01-17T22:00" digitado no fuso do evento → ISO com offset, como a API espera.
export function zonedLocalToIso(localDateTime: string, timeZone = DEFAULT_TIME_ZONE): string {
  const [datePart = '', timePart = '00:00'] = localDateTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const wallClockAsUtc = Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0);
  const offset = timeZoneOffsetMilliseconds(
    wallClockAsUtc - timeZoneOffsetMilliseconds(wallClockAsUtc, timeZone),
    timeZone,
  );
  return `${datePart}T${String(hour ?? 0).padStart(2, '0')}:${String(minute ?? 0).padStart(2, '0')}:00${offsetSuffix(offset)}`;
}
