import { describe, expect, it } from 'vitest';
import {
  ageOn,
  brazilianDateToIso,
  maskCnpjInput,
  maskCpfInput,
  maskPhoneInput,
  phoneToE164,
} from './input-masks.js';

describe('máscaras de digitação', () => {
  it('formata CPF, celular e CNPJ (inclusive alfanumérico)', () => {
    expect(maskCpfInput('52998224725')).toBe('529.982.247-25');
    expect(maskCpfInput('5299')).toBe('529.9');
    expect(maskPhoneInput('11999998888')).toBe('(11) 99999-8888');
    expect(maskPhoneInput('1133334444')).toBe('(11) 3333-4444');
    expect(maskCnpjInput('12abc34501de35')).toBe('12.ABC.345/01DE-35');
  });

  it('converte celular e data para o formato da API', () => {
    expect(phoneToE164('(11) 99999-8888')).toBe('+5511999998888');
    expect(phoneToE164('9999')).toBeNull();
    expect(brazilianDateToIso('20/04/1995')).toBe('1995-04-20');
    expect(brazilianDateToIso('31/02/1995')).toBeNull();
  });

  it('calcula a idade considerando se já fez aniversário no ano', () => {
    expect(ageOn('2008-12-10', new Date(2026, 11, 9))).toBe(17);
    expect(ageOn('2008-12-09', new Date(2026, 11, 9))).toBe(18);
  });
});
