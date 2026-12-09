import type { IncomingMessage } from 'node:http';
import { genRequestId, REQUEST_ID_HEADER } from './request-id.js';

function requestWithHeaders(headers: Record<string, string>): IncomingMessage {
  return { headers } as unknown as IncomingMessage;
}

describe('genRequestId', () => {
  it('reaproveita o id enviado pelo cliente', () => {
    const request = requestWithHeaders({ [REQUEST_ID_HEADER]: 'pedido-abc_123' });
    expect(genRequestId(request)).toBe('pedido-abc_123');
  });

  it('gera um UUID quando o cliente não envia', () => {
    const request = requestWithHeaders({});
    const requestId = genRequestId(request);
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(request.headers[REQUEST_ID_HEADER]).toBe(requestId);
  });

  it('descarta ids com caracteres inválidos ou longos demais', () => {
    expect(genRequestId(requestWithHeaders({ [REQUEST_ID_HEADER]: 'x; drop table' }))).not.toBe(
      'x; drop table',
    );
    const tooLong = 'a'.repeat(129);
    expect(genRequestId(requestWithHeaders({ [REQUEST_ID_HEADER]: tooLong }))).not.toBe(tooLong);
  });
});
