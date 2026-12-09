import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

export const REQUEST_ID_HEADER = 'x-request-id';

const VALID_REQUEST_ID = /^[\w-]{1,128}$/;

// O Fastify gera o id e grava no header da requisição, para o logger (pino-http) ler o mesmo valor.
export function genRequestId(request: IncomingMessage): string {
  const requestIdFromClient = request.headers[REQUEST_ID_HEADER];
  const requestId =
    typeof requestIdFromClient === 'string' && VALID_REQUEST_ID.test(requestIdFromClient)
      ? requestIdFromClient
      : randomUUID();
  request.headers[REQUEST_ID_HEADER] = requestId;
  return requestId;
}
