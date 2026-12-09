import { availabilityOf, selectCurrentLot, type LotStock } from './lot-selection.js';

const now = new Date('2027-03-10T12:00:00Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

function lot(overrides: Partial<LotStock> & Pick<LotStock, 'id' | 'sequence'>): LotStock {
  return { quantity: 100, held: 0, sold: 0, startsAt: null, endsAt: null, ...overrides };
}

describe('selectCurrentLot', () => {
  it('escolhe o lote de menor sequência com estoque', () => {
    const lots = [lot({ id: 'segundo', sequence: 2 }), lot({ id: 'primeiro', sequence: 1 })];
    expect(selectCurrentLot(lots, now)?.id).toBe('primeiro');
  });

  it('vira para o próximo lote quando o atual esgota', () => {
    const lots = [
      lot({ id: 'primeiro', sequence: 1, sold: 100 }),
      lot({ id: 'segundo', sequence: 2 }),
    ];
    expect(selectCurrentLot(lots, now)?.id).toBe('segundo');
  });

  it('conta reservas em andamento como indisponíveis', () => {
    const lots = [
      lot({ id: 'primeiro', sequence: 1, held: 60, sold: 40 }),
      lot({ id: 'segundo', sequence: 2 }),
    ];
    expect(selectCurrentLot(lots, now)?.id).toBe('segundo');
  });

  it('vira para o próximo lote quando o atual vence', () => {
    const lots = [
      lot({ id: 'primeiro', sequence: 1, endsAt: hoursFromNow(-1) }),
      lot({ id: 'segundo', sequence: 2 }),
    ];
    expect(selectCurrentLot(lots, now)?.id).toBe('segundo');
  });

  it('ignora lotes que ainda não começaram', () => {
    const lots = [lot({ id: 'futuro', sequence: 1, startsAt: hoursFromNow(2) })];
    expect(selectCurrentLot(lots, now)).toBeUndefined();
  });

  it('pula o lote que não tem a quantidade pedida inteira', () => {
    const lots = [
      lot({ id: 'primeiro', sequence: 1, sold: 98 }),
      lot({ id: 'segundo', sequence: 2 }),
    ];
    expect(selectCurrentLot(lots, now, 3)?.id).toBe('segundo');
  });
});

describe('availabilityOf', () => {
  it('available com bastante estoque', () => {
    expect(availabilityOf([lot({ id: 'a', sequence: 1 })], now)).toBe('available');
  });

  it('low com pouco estoque', () => {
    expect(availabilityOf([lot({ id: 'a', sequence: 1, sold: 85 })], now)).toBe('low');
  });

  it('sold_out quando nada resta', () => {
    expect(availabilityOf([lot({ id: 'a', sequence: 1, held: 10, sold: 90 })], now)).toBe(
      'sold_out',
    );
  });

  it('not_on_sale quando o único lote ainda não começou', () => {
    expect(availabilityOf([lot({ id: 'a', sequence: 1, startsAt: hoursFromNow(5) })], now)).toBe(
      'not_on_sale',
    );
  });

  it('sold_out quando todos os lotes já venceram', () => {
    expect(availabilityOf([lot({ id: 'a', sequence: 1, endsAt: hoursFromNow(-1) })], now)).toBe(
      'sold_out',
    );
  });
});
