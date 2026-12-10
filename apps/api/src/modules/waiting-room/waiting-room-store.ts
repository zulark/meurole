export const WAITING_ROOM_STORE = Symbol('WAITING_ROOM_STORE');

export type QueuePlacement =
  { state: 'admitted'; admittedUntilMs: number } | { state: 'waiting'; position: number };

// Estado da fila virtual. Posições começam em 1.
export interface WaitingRoomStore {
  // Idempotente: quem já está esperando ou admitido mantém o lugar.
  join(
    sessionId: string,
    userId: string,
    admitPerMinute: number,
    nowMs: number,
  ): Promise<QueuePlacement>;
  find(sessionId: string, userId: string, nowMs: number): Promise<QueuePlacement | null>;
  activeSessionIds(): Promise<string[]>;
  // Move até ceil(ritmo/60) usuários da espera para admitidos e limpa admissões vencidas.
  admitBatch(sessionId: string, nowMs: number, admissionTtlMs: number): Promise<number>;
}
