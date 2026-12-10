import { describe, expect, it } from 'vitest';
import {
  formatCents,
  formatCountdown,
  formatDayMonth,
  formatTime,
  zonedLocalToIso,
} from './format.js';

describe('formatCents', () => {
  it('formata em reais com espaço comum', () => {
    expect(formatCents(17_600)).toBe('R$ 176,00');
    expect(formatCents(123_456_789)).toBe('R$ 1.234.567,89');
  });
});

describe('datas no fuso do evento', () => {
  it('mostra dia/mês e hora no fuso informado, não no da máquina', () => {
    expect(formatDayMonth('2027-01-18T01:30:00Z')).toBe('17/01');
    expect(formatTime('2027-01-18T01:30:00Z')).toBe('22h30');
    expect(formatTime('2027-01-18T01:00:00Z')).toBe('22h');
  });

  it('converte o horário digitado para ISO com o offset do fuso', () => {
    expect(zonedLocalToIso('2027-01-17T22:00')).toBe('2027-01-17T22:00:00-03:00');
    expect(zonedLocalToIso('2027-07-17T22:30', 'Europe/Lisbon')).toBe('2027-07-17T22:30:00+01:00');
    expect(zonedLocalToIso('2027-01-17T22:30', 'Europe/Lisbon')).toBe('2027-01-17T22:30:00+00:00');
  });
});

describe('formatCountdown', () => {
  it('usa mm:ss e nunca fica negativo', () => {
    expect(formatCountdown(581)).toBe('09:41');
    expect(formatCountdown(-3)).toBe('00:00');
  });
});
