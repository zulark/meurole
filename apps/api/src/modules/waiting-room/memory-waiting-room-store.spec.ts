import { MemoryWaitingRoomStore } from './memory-waiting-room-store.js';

const SESSION = 'sessao-1';
const TTL_MS = 15 * 60_000;
const NOW = 1_000_000;

describe('MemoryWaitingRoomStore', () => {
  let store: MemoryWaitingRoomStore;

  beforeEach(() => {
    store = new MemoryWaitingRoomStore();
  });

  it('entra na fila por ordem de chegada e é idempotente', async () => {
    expect(await store.join(SESSION, 'ana', 60, NOW)).toEqual({ state: 'waiting', position: 1 });
    expect(await store.join(SESSION, 'bia', 60, NOW)).toEqual({ state: 'waiting', position: 2 });
    expect(await store.join(SESSION, 'ana', 60, NOW)).toEqual({ state: 'waiting', position: 1 });
    expect(await store.find(SESSION, 'bia', NOW)).toEqual({ state: 'waiting', position: 2 });
    expect(await store.find(SESSION, 'caio', NOW)).toBeNull();
    expect(await store.find('outra-sessao', 'ana', NOW)).toBeNull();
    expect(await store.activeSessionIds()).toEqual([SESSION]);
  });

  it('admite ceil(ritmo/60) por rodada, na ordem de chegada', async () => {
    for (const userId of ['ana', 'bia', 'caio', 'davi'])
      await store.join(SESSION, userId, 150, NOW);

    expect(await store.admitBatch(SESSION, NOW, TTL_MS)).toBe(3);
    expect(await store.find(SESSION, 'ana', NOW)).toEqual({
      state: 'admitted',
      admittedUntilMs: NOW + TTL_MS,
    });
    expect(await store.find(SESSION, 'caio', NOW)).toMatchObject({ state: 'admitted' });
    expect(await store.find(SESSION, 'davi', NOW)).toEqual({ state: 'waiting', position: 1 });
    expect(await store.join(SESSION, 'bia', 150, NOW)).toEqual({
      state: 'admitted',
      admittedUntilMs: NOW + TTL_MS,
    });
  });

  it('admite pelo menos um por rodada mesmo com ritmo baixo', async () => {
    await store.join(SESSION, 'ana', 1, NOW);
    await store.join(SESSION, 'bia', 1, NOW);
    expect(await store.admitBatch(SESSION, NOW, TTL_MS)).toBe(1);
    expect(await store.find(SESSION, 'bia', NOW)).toEqual({ state: 'waiting', position: 1 });
  });

  it('admissão vencida some e quem volta entra no fim da fila', async () => {
    await store.join(SESSION, 'ana', 60, NOW);
    await store.join(SESSION, 'bia', 60, NOW);
    await store.admitBatch(SESSION, NOW, TTL_MS);

    const afterExpiration = NOW + TTL_MS + 1;
    expect(await store.find(SESSION, 'ana', afterExpiration)).toBeNull();
    expect(await store.join(SESSION, 'ana', 60, afterExpiration)).toEqual({
      state: 'waiting',
      position: 2,
    });
  });

  it('sessão sai das ativas quando não sobra ninguém esperando nem admitido', async () => {
    await store.join(SESSION, 'ana', 60, NOW);
    await store.admitBatch(SESSION, NOW, TTL_MS);
    expect(await store.activeSessionIds()).toEqual([SESSION]);

    expect(await store.admitBatch(SESSION, NOW + TTL_MS, TTL_MS)).toBe(0);
    expect(await store.activeSessionIds()).toEqual([]);
    expect(await store.admitBatch(SESSION, NOW + TTL_MS, TTL_MS)).toBe(0);
  });
});
