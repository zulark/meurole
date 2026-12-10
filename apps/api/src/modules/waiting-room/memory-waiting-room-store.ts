import type { QueuePlacement, WaitingRoomStore } from './waiting-room-store.js';

interface SessionQueue {
  // Map mantém a ordem de inserção: a ordem de chegada na fila.
  waiting: Map<string, true>;
  admittedUntilByUser: Map<string, number>;
  admitPerMinute: number;
}

// Fila virtual em memória, para rodar sem Redis. Só funciona com uma instância da API: cada
// processo teria a sua própria fila, e reiniciar o processo esvazia a fila.
export class MemoryWaitingRoomStore implements WaitingRoomStore {
  private readonly queues = new Map<string, SessionQueue>();

  async join(
    sessionId: string,
    userId: string,
    admitPerMinute: number,
    nowMs: number,
  ): Promise<QueuePlacement> {
    let queue = this.queues.get(sessionId);
    const admittedUntilMs = queue?.admittedUntilByUser.get(userId);
    if (admittedUntilMs !== undefined && admittedUntilMs > nowMs) {
      return { state: 'admitted', admittedUntilMs };
    }
    if (!queue) {
      queue = { waiting: new Map(), admittedUntilByUser: new Map(), admitPerMinute };
      this.queues.set(sessionId, queue);
    }
    queue.admitPerMinute = admitPerMinute;
    queue.waiting.set(userId, true);
    return { state: 'waiting', position: positionOf(queue, userId) };
  }

  async find(sessionId: string, userId: string, nowMs: number): Promise<QueuePlacement | null> {
    const queue = this.queues.get(sessionId);
    if (!queue) return null;
    const admittedUntilMs = queue.admittedUntilByUser.get(userId);
    if (admittedUntilMs !== undefined && admittedUntilMs > nowMs) {
      return { state: 'admitted', admittedUntilMs };
    }
    if (queue.waiting.has(userId)) return { state: 'waiting', position: positionOf(queue, userId) };
    return null;
  }

  async activeSessionIds(): Promise<string[]> {
    return [...this.queues.keys()];
  }

  async admitBatch(sessionId: string, nowMs: number, admissionTtlMs: number): Promise<number> {
    const queue = this.queues.get(sessionId);
    if (!queue) return 0;
    for (const [userId, admittedUntilMs] of queue.admittedUntilByUser) {
      if (admittedUntilMs <= nowMs) queue.admittedUntilByUser.delete(userId);
    }
    const batchSize = Math.max(1, Math.ceil(queue.admitPerMinute / 60));
    let admitted = 0;
    for (const userId of queue.waiting.keys()) {
      if (admitted === batchSize) break;
      queue.waiting.delete(userId);
      queue.admittedUntilByUser.set(userId, nowMs + admissionTtlMs);
      admitted += 1;
    }
    if (queue.waiting.size === 0 && queue.admittedUntilByUser.size === 0) {
      this.queues.delete(sessionId);
    }
    return admitted;
  }
}

function positionOf(queue: SessionQueue, userId: string): number {
  let position = 1;
  for (const waitingUserId of queue.waiting.keys()) {
    if (waitingUserId === userId) return position;
    position += 1;
  }
  return position;
}
