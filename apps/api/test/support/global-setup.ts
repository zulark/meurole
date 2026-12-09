import type { TestProject } from 'vitest/node';
import { startInfra } from './containers.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
  }
}

// Containers sobem uma vez para toda a suíte de integração.
export default async function setup(project: TestProject) {
  const infra = await startInfra();
  project.provide('databaseUrl', infra.databaseUrl);
  project.provide('redisUrl', infra.redisUrl);
  return () => infra.stop();
}
