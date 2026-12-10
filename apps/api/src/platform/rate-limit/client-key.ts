import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

export const CLIENT_IP_HEADER = 'x-meurole-client-ip';
export const INTERNAL_TOKEN_HEADER = 'x-meurole-internal-token';

interface ClientRequest {
  ip: string;
  headers: Record<string, string | string[] | undefined>;
  user?: { id: string };
}

// Usuário logado conta por conta; anônimo conta por IP. O site chama a API pelo servidor, então
// o IP visto aqui é o dele: só aceitamos o IP repassado quando vem com o segredo compartilhado.
export function clientKey(request: ClientRequest, internalToken: string | undefined): string {
  if (request.user) return `user:${request.user.id}`;
  return `ip:${forwardedClientIp(request, internalToken) ?? request.ip}`;
}

// O próprio site, sem visitante por trás (leituras do catálogo que ele guarda em cache).
export function isInternalServerRequest(
  request: ClientRequest,
  internalToken: string | undefined,
): boolean {
  if (!internalToken || request.user) return false;
  const token = request.headers[INTERNAL_TOKEN_HEADER];
  return (
    typeof token === 'string' &&
    request.headers[CLIENT_IP_HEADER] === undefined &&
    sameSecret(token, internalToken)
  );
}

function forwardedClientIp(request: ClientRequest, internalToken: string | undefined) {
  if (!internalToken) return null;
  const token = request.headers[INTERNAL_TOKEN_HEADER];
  const clientIp = request.headers[CLIENT_IP_HEADER];
  if (typeof token !== 'string' || typeof clientIp !== 'string') return null;
  if (!sameSecret(token, internalToken)) return null;
  return isIP(clientIp) ? clientIp : null;
}

function sameSecret(received: string, expected: string): boolean {
  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return (
    receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes)
  );
}
