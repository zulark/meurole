import { createTestApp, type TestApp } from './support/test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  process.env.RATE_LIMIT_ENABLED = 'true';
  testApp = await createTestApp();
});

afterAll(async () => {
  delete process.env.RATE_LIMIT_ENABLED;
  await testApp?.close();
});

describe('rate limit', () => {
  it('responde 429 no formato ApiError depois do limite, contando por usuário no Redis', async () => {
    const user = await testApp.createUser('limite');
    const join = () =>
      testApp.app.inject({
        method: 'POST',
        url: '/v1/sessions/00000000-0000-4000-8000-000000000000/queue',
        headers: user.authorization,
      });

    for (let attempt = 0; attempt < 20; attempt++) {
      expect((await join()).statusCode).not.toBe(429);
    }
    const limited = await join();
    expect(limited.statusCode).toBe(429);
    expect(limited.json()).toMatchObject({ code: 'rate_limited' });
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);

    const otherUser = await testApp.createUser('limite-outro');
    const otherJoin = await testApp.app.inject({
      method: 'POST',
      url: '/v1/sessions/00000000-0000-4000-8000-000000000000/queue',
      headers: otherUser.authorization,
    });
    expect(otherJoin.statusCode).not.toBe(429);
  });

  it('não limita o health check', async () => {
    for (let attempt = 0; attempt < 130; attempt++) {
      const response = await testApp.app.inject({ method: 'GET', url: '/health/live' });
      expect(response.statusCode).toBe(200);
    }
  });
});
