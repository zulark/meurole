import { slugify, uniqueSlug } from './slug.js';

describe('slugify', () => {
  it('remove acentos, espaços e símbolos', () => {
    expect(slugify('  Festival de Verão — São Paulo 2027! ')).toBe(
      'festival-de-verao-sao-paulo-2027',
    );
  });

  it('gera slug único com sufixo', () => {
    const first = uniqueSlug('Show Ação');
    const second = uniqueSlug('Show Ação');
    expect(first).toMatch(/^show-acao-[0-9a-f]{6}$/);
    expect(first).not.toBe(second);
  });
});
