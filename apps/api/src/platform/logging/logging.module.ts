import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule, ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { REQUEST_ID_HEADER } from '../http/request-id.js';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          transport:
            env.NODE_ENV === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
          genReqId: (request) => String(request.headers[REQUEST_ID_HEADER]),
          customProps: (request) => ({
            userId: (request as { user?: { id: string } }).user?.id,
          }),
          redact: ['req.headers.authorization', 'req.headers.cookie', '*.cpf', '*.password'],
          // No Fastify o middie reescreve req.url; o caminho original fica em originalUrl.
          autoLogging: {
            ignore: (request) =>
              ((request as { originalUrl?: string }).originalUrl ?? request.url ?? '').startsWith(
                '/health',
              ),
          },
        },
      }),
    }),
  ],
})
export class LoggingModule {}
