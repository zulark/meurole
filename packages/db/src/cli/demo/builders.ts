import type { DemoLot, DemoSession, DemoTicketType } from './types.js';

const weekdayNames = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export type Weekday = (typeof weekdayNames)[number];

const todayWeekday = weekdayNames.indexOf(
  new Date()
    .toLocaleDateString('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'long' })
    .toLowerCase() as Weekday,
);

// Dias a partir de hoje até a ocorrência número `week` (0 = a próxima) do dia da semana.
// Começa sempre amanhã, para nenhuma sessão cair num horário que já passou.
export function dayOf(weekday: Weekday, week: number): number {
  const first = (weekdayNames.indexOf(weekday) - todayWeekday + 7) % 7 || 7;
  return first + week * 7;
}

export function on(
  weekday: Weekday,
  week: number,
  time: string,
  durationHours: number,
): DemoSession {
  return { dayOffset: dayOf(weekday, week), time, durationHours };
}

export function weekly(
  weekday: Weekday,
  time: string,
  durationHours: number,
  fromWeek: number,
  toWeek: number,
): DemoSession[] {
  const sessions: DemoSession[] = [];
  for (let week = fromWeek; week <= toWeek; week++)
    sessions.push(on(weekday, week, time, durationHours));
  return sessions;
}

// Dias seguidos a partir de um dia da semana (festival de sábado e domingo, congresso de dois dias).
export function run(
  weekday: Weekday,
  week: number,
  dayCount: number,
  time: string,
  durationHours: number,
): DemoSession[] {
  const first = dayOf(weekday, week);
  return Array.from({ length: dayCount }, (_, index) => ({
    dayOffset: first + index,
    time,
    durationHours,
  }));
}

// Temporada: vários dias da semana, cada um com seu horário, entre duas semanas.
export function season(
  timesByWeekday: Partial<Record<Weekday, string>>,
  durationHours: number,
  fromWeek: number,
  toWeek: number,
): DemoSession[] {
  const sessions: DemoSession[] = [];
  for (const [weekday, time] of Object.entries(timesByWeekday))
    if (time) sessions.push(...weekly(weekday as Weekday, time, durationHours, fromWeek, toWeek));
  return sessions.sort((first, second) => first.dayOffset - second.dayOffset);
}

export const reais = (value: number) => Math.round(value * 100);

export function single(
  price: number,
  quantity: number,
  soldRatio: number,
  name = 'Lote único',
): DemoLot[] {
  return [{ name, priceCents: reais(price), quantity, soldRatio }];
}

// Lotes que viram conforme vendem: 1º lote, 2º lote...
export function progressive(
  prices: number[],
  quantities: number | number[],
  soldRatios: number[],
): DemoLot[] {
  return prices.map((price, index) => ({
    name: `${index + 1}º lote`,
    priceCents: reais(price),
    quantity: typeof quantities === 'number' ? quantities : (quantities[index] ?? 0),
    soldRatio: soldRatios[index] ?? 0,
  }));
}

export function ticket(
  name: string,
  lots: DemoLot[],
  options: { description?: string; halfPrice?: boolean; maxPerOrder?: number } = {},
): DemoTicketType {
  return { name, halfPrice: true, ...options, lots };
}

export function freeEntry(quantity: number, soldRatio: number): DemoTicketType {
  return ticket('Entrada gratuita', single(0, quantity, soldRatio), {
    halfPrice: false,
    maxPerOrder: 4,
  });
}
