import { Inject, Injectable, Logger } from '@nestjs/common';
import type { QueueStatusDto } from '@meurole/contracts';
import { eventSessions } from '@meurole/db';
import { eq } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { notFound } from '../../platform/errors/domain-error.js';
import { AdmissionTokens } from './admission-token.js';
import { WAITING_ROOM_STORE, type WaitingRoomStore } from './waiting-room-store.js';

export const ADMISSION_TTL_MS = 15 * 60 * 1000;

@Injectable()
export class WaitingRoomService {
  private readonly logger = new Logger(WaitingRoomService.name);

  constructor(
    @Inject(WAITING_ROOM_STORE) private readonly store: WaitingRoomStore,
    private readonly db: DbService,
    private readonly admissionTokens: AdmissionTokens,
  ) {}

  async join(user: AuthUser, sessionId: string): Promise<QueueStatusDto> {
    const session = await this.findSession(user, sessionId);
    if (session.queueMode === 'off') return notRequired();

    const placement = await this.store.join(
      sessionId,
      user.id,
      session.queueAdmitPerMinute,
      Date.now(),
    );
    if (placement.state === 'admitted') {
      return this.admitted(user.id, sessionId, placement.admittedUntilMs);
    }
    return waiting(placement.position);
  }

  async status(user: AuthUser, sessionId: string): Promise<QueueStatusDto> {
    const session = await this.findSession(user, sessionId);
    if (session.queueMode === 'off') return notRequired();

    const placement = await this.store.find(sessionId, user.id, Date.now());
    if (placement?.state === 'admitted') {
      return this.admitted(user.id, sessionId, placement.admittedUntilMs);
    }
    if (placement?.state === 'waiting') return waiting(placement.position);
    return {
      state: 'not_in_queue',
      position: null,
      admissionToken: null,
      admissionExpiresAt: null,
    };
  }

  // Chamado a cada segundo pelo worker (com Redis) ou pelo agendador do processo HTTP (sem).
  async admitNextBatches(): Promise<number> {
    const sessionIds = await this.store.activeSessionIds();
    let admittedTotal = 0;
    for (const sessionId of sessionIds) {
      admittedTotal += await this.store.admitBatch(sessionId, Date.now(), ADMISSION_TTL_MS);
    }
    if (admittedTotal > 0) this.logger.debug({ admittedTotal }, 'usuários admitidos');
    return admittedTotal;
  }

  private async admitted(userId: string, sessionId: string, expiresAtMs: number) {
    const expiresAt = new Date(expiresAtMs);
    return {
      state: 'admitted' as const,
      position: null,
      admissionToken: await this.admissionTokens.issue(userId, sessionId, expiresAt),
      admissionExpiresAt: expiresAt.toISOString(),
    };
  }

  private async findSession(user: AuthUser, sessionId: string) {
    const [session] = await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .select({
          queueMode: eventSessions.queueMode,
          queueAdmitPerMinute: eventSessions.queueAdmitPerMinute,
        })
        .from(eventSessions)
        .where(eq(eventSessions.id, sessionId)),
    );
    if (!session) throw notFound('session_not_found', 'Sessão não encontrada.');
    return session;
  }
}

function notRequired(): QueueStatusDto {
  return { state: 'not_required', position: null, admissionToken: null, admissionExpiresAt: null };
}

function waiting(position: number): QueueStatusDto {
  return { state: 'waiting', position, admissionToken: null, admissionExpiresAt: null };
}
