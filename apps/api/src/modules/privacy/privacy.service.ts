import { Injectable } from '@nestjs/common';
import type {
  AccountDeletionDto,
  DataExport,
  RequestAccountDeletionInput,
} from '@meurole/contracts';
import {
  eventFavorites,
  eventSessions,
  events,
  organizationMembers,
  organizations,
  orders,
  refunds,
  tickets,
  users,
} from '@meurole/db';
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { SupabaseAuthAdmin } from '../../platform/auth/supabase-auth-admin.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict, forbidden, unprocessable } from '../../platform/errors/domain-error.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';
import { IdentityService } from '../identity/identity.service.js';
import { MembershipService } from '../membership/membership.service.js';
import { toRefundDtos } from '../refunds/refund-views.js';
import { loadOrderViews } from '../sales/order-views.js';
import { TicketsService } from '../sales/tickets.service.js';

const refundsInProgress = ['requested', 'approved', 'processing'] as const;

@Injectable()
export class PrivacyService {
  constructor(
    private readonly db: DbService,
    private readonly identity: IdentityService,
    private readonly tickets: TicketsService,
    private readonly dataProtection: DataProtectionService,
    private readonly authAdmin: SupabaseAuthAdmin,
    private readonly membership: MembershipService,
  ) {}

  async exportData(user: AuthUser): Promise<DataExport> {
    const [snapshot, consents, ticketList] = await Promise.all([
      this.db.transaction(userContext(user), async (transaction) => {
        const [account] = await transaction.select().from(users).where(eq(users.id, user.id));
        const memberships = await transaction
          .select({
            id: organizations.id,
            name: organizations.name,
            role: organizationMembers.role,
            joinedAt: organizationMembers.createdAt,
          })
          .from(organizationMembers)
          .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
          .where(eq(organizationMembers.userId, user.id))
          .orderBy(asc(organizations.name));
        const orderRows = await transaction
          .select({ id: orders.id })
          .from(orders)
          .where(eq(orders.userId, user.id))
          .orderBy(desc(orders.createdAt));
        const orderViews = await loadOrderViews(
          transaction,
          orderRows.map((row) => row.id),
        );
        const favoriteRows = await transaction
          .select({
            eventId: eventFavorites.eventId,
            title: events.title,
            savedAt: eventFavorites.createdAt,
          })
          .from(eventFavorites)
          .innerJoin(events, eq(events.id, eventFavorites.eventId))
          .where(eq(eventFavorites.userId, user.id))
          .orderBy(desc(eventFavorites.createdAt));
        const refundRows = await transaction
          .select()
          .from(refunds)
          .where(eq(refunds.userId, user.id))
          .orderBy(desc(refunds.createdAt));
        return {
          account,
          memberships,
          favoriteRows,
          orderViews,
          refundViews: await toRefundDtos(transaction, refundRows),
        };
      }),
      this.identity.listConsents(user),
      this.tickets.listMine(user),
    ]);

    const { account } = snapshot;
    return {
      generatedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: account?.email ?? user.email ?? '',
        fullName: account?.fullName ?? null,
        cpf: account?.cpfEncrypted ? this.dataProtection.decrypt(account.cpfEncrypted) : null,
        phone: account?.phone ?? null,
        birthDate: account?.birthDate ?? null,
        createdAt: (account?.createdAt ?? new Date()).toISOString(),
      },
      consents,
      organizations: snapshot.memberships.map((membership) => ({
        ...membership,
        joinedAt: membership.joinedAt.toISOString(),
      })),
      favorites: snapshot.favoriteRows.map((favorite) => ({
        ...favorite,
        savedAt: favorite.savedAt.toISOString(),
      })),
      orders: snapshot.orderViews,
      tickets: ticketList,
      refunds: snapshot.refundViews,
    };
  }

  // Exclusão a pedido da pessoa: só depois de resolver o que ainda depende da conta
  // (empresas sem outro proprietário, ingressos futuros, pedidos e reembolsos em andamento).
  async deleteAccount(
    user: AuthUser,
    input: RequestAccountDeletionInput,
  ): Promise<AccountDeletionDto> {
    const deletedAt = await this.db.transaction(userContext(user), async (transaction) => {
      const [account] = await transaction.select().from(users).where(eq(users.id, user.id));
      if (account?.deletedAt) throw forbidden('account_deleted', 'Esta conta já foi excluída.');
      const email = (account?.email ?? user.email ?? '').toLowerCase();
      if (input.confirmEmail !== email)
        throw unprocessable(
          'deletion_confirmation_mismatch',
          'Digite o e-mail da conta exatamente como cadastrado para confirmar.',
        );

      await this.assertNothingPending(transaction, user.id);
      if (!account) return new Date();
      // Cancelar no provedor é idempotente: se a transação falhar depois, repetir não tem efeito extra.
      await this.membership.cancelForAccountDeletion(transaction, user.id);

      const [result] = await transaction.execute<{ deleted_at: Date | string }>(
        sql`select app.anonymize_current_user() as deleted_at`,
      );
      return new Date(result!.deleted_at);
    });

    const signInRemoved = await this.authAdmin.softDeleteUser(user.id);
    return { deletedAt: deletedAt.toISOString(), signInRemoved };
  }

  private async assertNothingPending(transaction: DbTransaction, userId: string): Promise<void> {
    const ownedOrganizations = await transaction
      .select({ id: organizations.id, name: organizations.name })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(and(eq(organizationMembers.userId, userId), eq(organizationMembers.role, 'owner')));
    for (const organization of ownedOrganizations) {
      await this.db.switchOrganization(transaction, organization.id);
      const [owners] = await transaction
        .select({ count: sql<number>`count(*)::int` })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organization.id),
            eq(organizationMembers.role, 'owner'),
          ),
        );
      if ((owners?.count ?? 0) <= 1)
        throw conflict(
          'sole_organization_owner',
          `Você é o único proprietário de "${organization.name}". Passe a propriedade para outra pessoa da equipe antes de excluir a conta.`,
        );
    }
    await this.db.switchOrganization(transaction, '');

    const [upcomingTicket] = await transaction
      .select({ id: tickets.id })
      .from(tickets)
      .innerJoin(eventSessions, eq(eventSessions.id, tickets.sessionId))
      .where(
        and(
          eq(tickets.ownerUserId, userId),
          eq(tickets.status, 'valid'),
          gt(eventSessions.startsAt, new Date()),
        ),
      )
      .limit(1);
    if (upcomingTicket)
      throw conflict(
        'upcoming_tickets',
        'Você tem ingressos para eventos que ainda vão acontecer. Peça o reembolso ou espere o evento passar antes de excluir a conta.',
      );

    const [pendingOrder] = await transaction
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.userId, userId), eq(orders.status, 'awaiting_payment')))
      .limit(1);
    if (pendingOrder)
      throw conflict(
        'pending_orders',
        'Você tem um pedido aguardando pagamento. Cancele o pedido ou espere ele expirar.',
      );

    const [openRefund] = await transaction
      .select({ id: refunds.id })
      .from(refunds)
      .where(and(eq(refunds.userId, userId), inArray(refunds.status, [...refundsInProgress])))
      .limit(1);
    if (openRefund)
      throw conflict(
        'refunds_in_progress',
        'Há um reembolso em andamento. Espere ele terminar antes de excluir a conta.',
      );
  }
}
