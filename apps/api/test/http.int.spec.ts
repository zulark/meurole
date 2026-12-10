import { createTestApp, type TestApp } from './support/test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp?.close();
});

describe('HTTP', () => {
  it('GET /health/live', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/health/live' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'up' });
  });

  it('GET /health/ready verifica banco e Redis', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/health/ready' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'up', checks: { database: 'up', redis: 'up' } });
  });

  it('propaga o x-request-id', async () => {
    const response = await testApp.app.inject({
      method: 'GET',
      url: '/health/live',
      headers: { 'x-request-id': 'abc-123' },
    });
    expect(response.headers['x-request-id']).toBe('abc-123');
  });

  it('GET /v1/me sem token → 401 no formato ApiError', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/v1/me' });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'unauthorized', message: 'token ausente' });
    expect(response.json().requestId).toBeTruthy();
  });

  it('GET /v1/me com token de outro emissor → 401', async () => {
    const token = await testApp.signToken({}, { issuer: 'https://outro.supabase.co/auth/v1' });
    const response = await testApp.app.inject({
      method: 'GET',
      url: '/v1/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(401);
  });

  it('erro de validação → 400 com detalhes por campo', async () => {
    const user = await testApp.createUser();
    const response = await testApp.app.inject({
      method: 'PUT',
      url: '/v1/me/profile',
      headers: user.authorization,
      payload: { fullName: '' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().details.fieldErrors.fullName).toBeDefined();
  });

  it('expõe o OpenAPI em /docs/json com as rotas dos módulos', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/docs/json' });
    expect(response.statusCode).toBe(200);
    const openApiDocument = response.json();
    expect(Object.keys(openApiDocument.paths)).toEqual(
      expect.arrayContaining([
        '/health/live',
        '/v1/me',
        '/v1/me/profile',
        '/v1/organizations',
        '/v1/organizations/{organizationId}/events',
        '/v1/catalog/events',
        '/v1/catalog/events/{eventReference}',
        '/v1/catalog/organizers/{slug}',
      ]),
    );
    expect(openApiDocument.components.securitySchemes.bearer).toBeDefined();
  });
});
