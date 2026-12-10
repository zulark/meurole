import 'reflect-metadata';
import { Logger as NestLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { parseEnv } from './platform/config/env.js';
import { WorkerModule } from './worker.module.js';

if (parseEnv().REDIS_URL) {
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  await app.init();
} else {
  new NestLogger('Worker').warn(
    'sem REDIS_URL: as rotinas rodam dentro do processo HTTP; o worker não tem o que fazer',
  );
}
