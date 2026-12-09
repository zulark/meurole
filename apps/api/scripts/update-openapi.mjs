// Regenera packages/api-client/openapi.json e os tipos do client a partir do código da API.
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const run = (command, args, cwd) => {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, UPDATE_OPENAPI: '1' },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run(
  'npx',
  ['vitest', 'run', '--project', 'integration', 'test/openapi.int.spec.ts'],
  process.cwd(),
);
run('pnpm', ['--filter', '@meurole/api-client', 'generate'], process.cwd());
