import { Injectable } from '@nestjs/common';
import type {
  CreateLotInput,
  CreateTicketTypeInput,
  LotDto,
  TicketTypeDto,
  UpdateLotInput,
  UpdateTicketTypeInput,
} from '@meurole/contracts';
import { lots, newId, ticketTypes } from '@meurole/db';
import { asc, eq, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict, unprocessable } from '../../platform/errors/domain-error.js';
import { isCheckViolation } from '../../platform/errors/postgres-errors.js';
import type { OrganizationAccess } from '../organizations/organization-access.js';
import { findEditableEvent, findLot, findSession, findTicketType } from './catalog-lookups.js';
import { toLotDto, toTicketTypeDto } from './event-tree.js';
import { hasStockMovement } from './sessions.service.js';

@Injectable()
export class TicketTypesService {
  constructor(private readonly db: DbService) {}

  async create(
    user: AuthUser,
    access: OrganizationAccess,
    sessionId: string,
    input: CreateTicketTypeInput,
  ): Promise<TicketTypeDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const session = await findSession(transaction, access.organizationId, sessionId);
        await findEditableEvent(transaction, access.organizationId, session.eventId);
        const [created] = await transaction
          .insert(ticketTypes)
          .values({
            id: newId(),
            organizationId: access.organizationId,
            eventId: session.eventId,
            sessionId,
            ...input,
          })
          .returning();
        return toTicketTypeDto(created!, []);
      },
    );
  }

  async update(
    user: AuthUser,
    access: OrganizationAccess,
    ticketTypeId: string,
    input: UpdateTicketTypeInput,
  ): Promise<TicketTypeDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const ticketType = await findTicketType(transaction, access.organizationId, ticketTypeId);
        await findEditableEvent(transaction, access.organizationId, ticketType.eventId);
        const [updated] = await transaction
          .update(ticketTypes)
          .set(input)
          .where(eq(ticketTypes.id, ticketTypeId))
          .returning();
        return toTicketTypeDto(updated!, await this.lotsOf(transaction, ticketTypeId));
      },
    );
  }

  async remove(user: AuthUser, access: OrganizationAccess, ticketTypeId: string): Promise<void> {
    await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const ticketType = await findTicketType(transaction, access.organizationId, ticketTypeId);
        await findEditableEvent(transaction, access.organizationId, ticketType.eventId);
        if (await hasStockMovement(transaction, eq(lots.ticketTypeId, ticketTypeId))) {
          throw conflict(
            'ticket_type_has_sales',
            'Tipo com vendas não pode ser excluído; oculte-o.',
          );
        }
        await transaction.delete(ticketTypes).where(eq(ticketTypes.id, ticketTypeId));
      },
    );
  }

  async createLot(
    user: AuthUser,
    access: OrganizationAccess,
    ticketTypeId: string,
    input: CreateLotInput,
  ): Promise<LotDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const ticketType = await findTicketType(transaction, access.organizationId, ticketTypeId);
        await findEditableEvent(transaction, access.organizationId, ticketType.eventId);

        // Trava o tipo para que dois lotes criados ao mesmo tempo não disputem a mesma sequência.
        await transaction
          .select({ id: ticketTypes.id })
          .from(ticketTypes)
          .where(eq(ticketTypes.id, ticketTypeId))
          .for('update');
        const [lastSequence] = await transaction
          .select({ value: sql<number>`coalesce(max(${lots.sequence}), 0)` })
          .from(lots)
          .where(eq(lots.ticketTypeId, ticketTypeId));

        const [created] = await transaction
          .insert(lots)
          .values({
            id: newId(),
            organizationId: access.organizationId,
            eventId: ticketType.eventId,
            sessionId: ticketType.sessionId,
            ticketTypeId,
            sequence: Number(lastSequence?.value ?? 0) + 1,
            name: input.name,
            priceCents: input.priceCents,
            halfPriceCents: ticketType.halfPriceEnabled
              ? (input.halfPriceCents ?? Math.floor(input.priceCents / 2))
              : null,
            quantity: input.quantity,
            startsAt: input.startsAt ? new Date(input.startsAt) : null,
            endsAt: input.endsAt ? new Date(input.endsAt) : null,
          })
          .returning();
        return toLotDto(created!);
      },
    );
  }

  async updateLot(
    user: AuthUser,
    access: OrganizationAccess,
    lotId: string,
    input: UpdateLotInput,
  ): Promise<LotDto> {
    try {
      return await this.db.transaction(
        organizationContext(user, access.organizationId),
        async (transaction) => {
          const lot = await findLot(transaction, access.organizationId, lotId);
          await findEditableEvent(transaction, access.organizationId, lot.eventId);
          const [updated] = await transaction
            .update(lots)
            .set({
              ...input,
              startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
              endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
            })
            .where(eq(lots.id, lotId))
            .returning();
          return toLotDto(updated!);
        },
      );
    } catch (error) {
      if (isCheckViolation(error, 'lots_stock_within_quantity')) {
        throw unprocessable(
          'lot_quantity_below_sold',
          'A quantidade não pode ficar abaixo do que já foi vendido ou está reservado.',
        );
      }
      throw error;
    }
  }

  async removeLot(user: AuthUser, access: OrganizationAccess, lotId: string): Promise<void> {
    await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const lot = await findLot(transaction, access.organizationId, lotId);
        await findEditableEvent(transaction, access.organizationId, lot.eventId);
        if (lot.held + lot.sold > 0) {
          throw conflict('lot_has_sales', 'Lote com vendas ou reservas não pode ser excluído.');
        }
        await transaction.delete(lots).where(eq(lots.id, lotId));
      },
    );
  }

  private lotsOf(transaction: DbTransaction, ticketTypeId: string) {
    return transaction
      .select()
      .from(lots)
      .where(eq(lots.ticketTypeId, ticketTypeId))
      .orderBy(asc(lots.sequence));
  }
}
