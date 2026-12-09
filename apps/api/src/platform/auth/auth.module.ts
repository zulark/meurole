import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AuthGuard } from './auth.guard.js';
import { JWT_KEY_SOURCE, JwtVerifier, supabaseJwks } from './jwt-verifier.js';
import { MeController } from './me.controller.js';

@Module({
  controllers: [MeController],
  providers: [
    {
      provide: JWT_KEY_SOURCE,
      inject: [ENV],
      useFactory: (env: Env) => supabaseJwks(env.SUPABASE_URL),
    },
    JwtVerifier,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [JwtVerifier],
})
export class AuthModule {}
