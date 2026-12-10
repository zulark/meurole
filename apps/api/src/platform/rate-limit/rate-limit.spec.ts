import {
  CLIENT_IP_HEADER,
  clientKey,
  INTERNAL_TOKEN_HEADER,
  isInternalServerRequest,
} from './client-key.js';
import { MemoryRateLimitStore } from './rate-limit.store.js';

const TOKEN = 'a'.repeat(32);

describe('MemoryRateLimitStore', () => {
  it('conta na janela e recomeça quando ela vence', async () => {
    let now = 0;
    const store = new MemoryRateLimitStore(() => now);
    expect(await store.hit('k', 1_000)).toEqual({ count: 1, resetInMs: 1_000 });
    now = 400;
    expect(await store.hit('k', 1_000)).toEqual({ count: 2, resetInMs: 600 });
    now = 1_000;
    expect((await store.hit('k', 1_000)).count).toBe(1);
  });

  it('separa as chaves', async () => {
    const store = new MemoryRateLimitStore(() => 0);
    await store.hit('a', 1_000);
    expect((await store.hit('b', 1_000)).count).toBe(1);
  });
});

describe('clientKey', () => {
  const forwarded = { [INTERNAL_TOKEN_HEADER]: TOKEN, [CLIENT_IP_HEADER]: '203.0.113.7' };

  it('usa a conta quando há usuário', () => {
    expect(clientKey({ ip: '10.0.0.1', headers: forwarded, user: { id: 'u1' } }, TOKEN)).toBe(
      'user:u1',
    );
  });

  it('aceita o IP repassado com o segredo certo', () => {
    expect(clientKey({ ip: '10.0.0.1', headers: forwarded }, TOKEN)).toBe('ip:203.0.113.7');
  });

  it('ignora o IP repassado sem segredo válido ou com IP malformado', () => {
    const wrongToken = { ...forwarded, [INTERNAL_TOKEN_HEADER]: 'b'.repeat(32) };
    expect(clientKey({ ip: '10.0.0.1', headers: wrongToken }, TOKEN)).toBe('ip:10.0.0.1');
    expect(clientKey({ ip: '10.0.0.1', headers: forwarded }, undefined)).toBe('ip:10.0.0.1');
    const badIp = { ...forwarded, [CLIENT_IP_HEADER]: 'nao-e-ip' };
    expect(clientKey({ ip: '10.0.0.1', headers: badIp }, TOKEN)).toBe('ip:10.0.0.1');
  });
});

describe('isInternalServerRequest', () => {
  it('reconhece o site pelo segredo quando não há visitante repassado', () => {
    const headers = { [INTERNAL_TOKEN_HEADER]: TOKEN };
    expect(isInternalServerRequest({ ip: '10.0.0.1', headers }, TOKEN)).toBe(true);
    expect(isInternalServerRequest({ ip: '10.0.0.1', headers }, undefined)).toBe(false);
    const withVisitor = { ...headers, [CLIENT_IP_HEADER]: '203.0.113.7' };
    expect(isInternalServerRequest({ ip: '10.0.0.1', headers: withVisitor }, TOKEN)).toBe(false);
    const wrong = { [INTERNAL_TOKEN_HEADER]: 'b'.repeat(32) };
    expect(isInternalServerRequest({ ip: '10.0.0.1', headers: wrong }, TOKEN)).toBe(false);
  });
});
