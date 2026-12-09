import { readFile, writeFile } from 'node:fs/promises';
import { buildOpenApiDocument } from '../src/platform/http/swagger.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// Os apps compilam contra este arquivo; o teste falha se o código mudar sem regenerá-lo.
// Para atualizar: pnpm --filter @meurole/api openapi:update
const OPENAPI_FILE = new URL('../../../packages/api-client/openapi.json', import.meta.url);

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp?.close();
});

it('o contrato OpenAPI versionado está em dia com a API', async () => {
  const document = `${JSON.stringify(buildOpenApiDocument(testApp.app), null, 2)}\n`;
  if (process.env.UPDATE_OPENAPI === '1') await writeFile(OPENAPI_FILE, document);
  const committed = await readFile(OPENAPI_FILE, 'utf8').catch(() => '');
  expect(committed, 'rode pnpm --filter @meurole/api openapi:update').toBe(document);
});
