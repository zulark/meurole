export const QUEUES = {
  platform: 'platform',
  salesMaintenance: 'sales-maintenance',
  domainEvents: 'domain-events',
} as const;

export const JOBS = {
  heartbeat: 'platform.heartbeat',
  expireOrders: 'orders.expire',
  relayOutbox: 'outbox.relay',
  admitWaitingRoom: 'waiting-room.admit',
  reconcilePayments: 'payments.reconcile',
  expireMemberships: 'memberships.expire',
} as const;
