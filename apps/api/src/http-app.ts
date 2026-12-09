import { RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ENV } from './platform/config/config.module.js';
import type { Env } from './platform/config/env.js';
import { HttpExceptionFilter } from './platform/http/http-exception.filter.js';
import { genRequestId, REQUEST_ID_HEADER } from './platform/http/request-id.js';
import { setupSwagger } from './platform/http/swagger.js';

export function createFastifyAdapter(): FastifyAdapter {
  return new FastifyAdapter({
    trustProxy: true,
    bodyLimit: 1_048_576,
    requestIdHeader: false,
    genReqId: genRequestId,
  });
}

export async function createHttpApp(): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, createFastifyAdapter(), {
    bufferLogs: true,
    // Corpo cru disponível para verificar a assinatura dos webhooks do Stripe.
    rawBody: true,
  });
  return configureHttpApp(app);
}

// Usado também pelos testes, que montam o módulo com providers substituídos.
export function configureHttpApp(app: NestFastifyApplication): NestFastifyApplication {
  const env = app.get<Env>(ENV);
  app.useLogger(app.get(Logger));
  app.useGlobalFilters(new HttpExceptionFilter());
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRequest', async (request, reply) => {
      void reply.header(REQUEST_ID_HEADER, request.id);
    });
  app.setGlobalPrefix('v1', { exclude: [{ path: 'health/{*path}', method: RequestMethod.ALL }] });
  app.enableCors({ origin: env.CORS_ORIGINS.length ? env.CORS_ORIGINS : false });
  app.enableShutdownHooks();
  if (env.SWAGGER_ENABLED ?? env.NODE_ENV !== 'production') setupSwagger(app);
  return app;
}
