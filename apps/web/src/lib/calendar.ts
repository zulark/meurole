// Datas da linha do tempo no fuso de São Paulo (padrão dos eventos).
const TIME_ZONE = 'America/Sao_Paulo';

export function localDateKey(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
}

export function nextDays(count: number, from = new Date()): string[] {
  return Array.from({ length: count }, (_, index) =>
    localDateKey(new Date(from.getTime() + index * 86_400_000)),
  );
}

// Meio-dia UTC evita que o dia "pule" ao formatar no fuso local.
function noonOf(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00Z`);
}

export function weekdayShort(dateKey: string): string {
  return noonOf(dateKey)
    .toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' })
    .replace('.', '');
}

export function dayNumber(dateKey: string): string {
  return dateKey.slice(8, 10);
}

export function monthShort(dateKey: string): string {
  return noonOf(dateKey)
    .toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' })
    .replace('.', '');
}

export function longDayLabel(dateKey: string, today = localDateKey(new Date())): string {
  const tomorrow = localDateKey(new Date(Date.now() + 86_400_000));
  if (dateKey === today) return 'Hoje';
  if (dateKey === tomorrow) return 'Amanhã';
  const label = noonOf(dateKey).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Intervalo [início, fim) do dia em São Paulo, em ISO (UTC−3, sem horário de verão desde 2019).
export function dayRangeIso(dateKey: string): { from: string; to: string } {
  const from = new Date(`${dateKey}T00:00:00-03:00`);
  return { from: from.toISOString(), to: new Date(from.getTime() + 86_400_000).toISOString() };
}
