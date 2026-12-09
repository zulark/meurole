import { Global, Module } from '@nestjs/common';
import { createDb } from '@meurole/db';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { DB_HANDLE, DbService } from './db.service.js';

@Global()
@Module({
  providers: [
    {
      provide: DB_HANDLE,
      inject: [ENV],
      useFactory: (env: Env) =>
        createDb(env.DATABASE_URL, {
          max: env.DB_POOL_MAX,
          prepare: env.DB_PREPARE,
          statementTimeoutMs: env.DB_STATEMENT_TIMEOUT_MS,
          applicationName: 'meurole-api',
        }),
    },
    DbService,
  ],
  exports: [DbService],
})
export class DbModule {}
