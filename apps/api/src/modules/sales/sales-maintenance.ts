import { Injectable } from '@nestjs/common';
import { OutboxRelay } from '../../platform/outbox/outbox-relay.js';
import { JOBS } from '../../platform/queue/queue.constants.js';
import { MembershipExpirationService } from '../membership/membership-expiration.service.js';
import { PaymentReconciliationService } from '../refunds/payment-reconciliation.service.js';
import { WaitingRoomService } from '../waiting-room/waiting-room.service.js';
import { OrderExpirationService } from './order-expiration.service.js';

export const MAINTENANCE_SCHEDULE = [
  { name: JOBS.relayOutbox, every: 1_000 },
  { name: JOBS.admitWaitingRoom, every: 1_000 },
  { name: JOBS.expireOrders, every: 5_000 },
  { name: JOBS.reconcilePayments, every: 5 * 60_000 },
  { name: JOBS.expireMemberships, every: 10 * 60_000 },
] as const;

// Rotinas da venda: as mesmas no worker BullMQ (com Redis) e no agendador do processo HTTP (sem).
@Injectable()
export class SalesMaintenance {
  constructor(
    private readonly outboxRelay: OutboxRelay,
    private readonly waitingRoom: WaitingRoomService,
    private readonly orderExpiration: OrderExpirationService,
    private readonly reconciliation: PaymentReconciliationService,
    private readonly membershipExpiration: MembershipExpirationService,
  ) {}

  async run(jobName: string): Promise<void> {
    if (jobName === JOBS.relayOutbox) {
      // Esvazia o backlog em lotes antes de devolver o worker.
      while ((await this.outboxRelay.relayBatch()) > 0);
    } else if (jobName === JOBS.admitWaitingRoom) {
      await this.waitingRoom.admitNextBatches();
    } else if (jobName === JOBS.expireOrders) {
      while ((await this.orderExpiration.expireDue()) > 0);
    } else if (jobName === JOBS.reconcilePayments) {
      await this.reconciliation.reconcile();
    } else if (jobName === JOBS.expireMemberships) {
      while ((await this.membershipExpiration.expireDue()) > 0);
    }
  }
}
