import { Injectable } from '@nestjs/common';
import type {
  AddAccessCodesInput,
  AddAccessListEntriesInput,
  CreateSalesWindowInput,
  SalesWindowDto,
  UpdateSalesWindowInput,
} from '@meurole/contracts';
import {
  accessCodes,
  accessListEntries,
  newId,
  salesWindows,
  salesWindowTicketTypes,
  ticketTypes,
} from '@meurole/db';
import { and, count, eq, inArray } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { unprocessable } from '../../platform/errors/domain-error.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';
import type { OrganizationAccess } from '../organizations/organization-access.js';
import { findEditableEvent, findSalesWindow, findSession } from './catalog-lookups.js';
import { toSalesWindowDto, type SalesWindowRow } from './event-tree.js';

@Injectable()
export class SalesWindowsService {
  constructor(
    private readonly db: DbService,
    private readonly dataProtection: DataProtectionService,
  ) {}

  async create(
    user: AuthUser,
    access: OrganizationAccess,
    sessionId: string,
    input: CreateSalesWindowInput,
  ): Promise<SalesWindowDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const session = await findSession(transaction, access.organizationId, sessionId);
        await findEditableEvent(transaction, access.organizationId, session.eventId);
        await assertTicketTypesBelongToSession(transaction, sessionId, input.ticketTypeIds);

        const [created] = await transaction
          .insert(salesWindows)
          .values({
            id: newId(),
            organizationId: access.organizationId,
            eventId: session.eventId,
            sessionId,
            kind: input.kind,
            name: input.name,
            startsAt: new Date(input.startsAt),
            endsAt: new Date(input.endsAt),
            maxTicketsPerUser: input.maxTicketsPerUser,
          })
          .returning();
        await this.replaceTicketTypes(transaction, created!, input.ticketTypeIds);
        return this.dtoWithin(transaction, created!);
      },
    );
  }

  async update(
    user: AuthUser,
    access: OrganizationAccess,
    salesWindowId: string,
    input: UpdateSalesWindowInput,
  ): Promise<SalesWindowDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const salesWindow = await findSalesWindow(
          transaction,
          access.organizationId,
          salesWindowId,
        );
        await findEditableEvent(transaction, access.organizationId, salesWindow.eventId);

        const startsAt = input.startsAt ? new Date(input.startsAt) : salesWindow.startsAt;
        const endsAt = input.endsAt ? new Date(input.endsAt) : salesWindow.endsAt;
        if (endsAt <= startsAt) {
          throw unprocessable('invalid_period', 'O fim da janela deve ser depois do início.');
        }

        const [updated] = await transaction
          .update(salesWindows)
          .set({ name: input.name, startsAt, endsAt, maxTicketsPerUser: input.maxTicketsPerUser })
          .where(eq(salesWindows.id, salesWindowId))
          .returning();

        if (input.ticketTypeIds) {
          await assertTicketTypesBelongToSession(
            transaction,
            salesWindow.sessionId,
            input.ticketTypeIds,
          );
          await this.replaceTicketTypes(transaction, updated!, input.ticketTypeIds);
        }
        return this.dtoWithin(transaction, updated!);
      },
    );
  }

  async remove(user: AuthUser, access: OrganizationAccess, salesWindowId: string): Promise<void> {
    await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const salesWindow = await findSalesWindow(
          transaction,
          access.organizationId,
          salesWindowId,
        );
        await findEditableEvent(transaction, access.organizationId, salesWindow.eventId);
        await transaction.delete(salesWindows).where(eq(salesWindows.id, salesWindowId));
      },
    );
  }

  async addAccessCodes(
    user: AuthUser,
    access: OrganizationAccess,
    salesWindowId: string,
    input: AddAccessCodesInput,
  ): Promise<SalesWindowDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const salesWindow = await findSalesWindow(
          transaction,
          access.organizationId,
          salesWindowId,
        );
        await findEditableEvent(transaction, access.organizationId, salesWindow.eventId);
        if (salesWindow.kind !== 'code') {
          throw unprocessable(
            'wrong_sales_window_kind',
            'Códigos só valem para janelas do tipo "code".',
          );
        }
        await transaction
          .insert(accessCodes)
          .values(
            input.codes.map((accessCode) => ({
              id: newId(),
              organizationId: access.organizationId,
              salesWindowId,
              codeHash: this.dataProtection.hash(normalizeAccessCode(accessCode.code)),
              maxUses: accessCode.maxUses,
            })),
          )
          .onConflictDoNothing();
        return this.dtoWithin(transaction, salesWindow);
      },
    );
  }

  async addAccessListEntries(
    user: AuthUser,
    access: OrganizationAccess,
    salesWindowId: string,
    input: AddAccessListEntriesInput,
  ): Promise<SalesWindowDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const salesWindow = await findSalesWindow(
          transaction,
          access.organizationId,
          salesWindowId,
        );
        await findEditableEvent(transaction, access.organizationId, salesWindow.eventId);
        if (salesWindow.kind !== 'list') {
          throw unprocessable(
            'wrong_sales_window_kind',
            'Listas só valem para janelas do tipo "list".',
          );
        }
        await transaction
          .insert(accessListEntries)
          .values(
            input.entries
              .map((entry) =>
                'cpf' in entry
                  ? {
                      identifierKind: 'cpf' as const,
                      identifierHash: this.dataProtection.hash(entry.cpf),
                    }
                  : {
                      identifierKind: 'email' as const,
                      identifierHash: this.dataProtection.hash(entry.email),
                    },
              )
              .map((identifier) => ({
                ...identifier,
                salesWindowId,
                organizationId: access.organizationId,
              })),
          )
          .onConflictDoNothing();
        return this.dtoWithin(transaction, salesWindow);
      },
    );
  }

  private async replaceTicketTypes(
    transaction: DbTransaction,
    salesWindow: SalesWindowRow,
    ticketTypeIds: string[],
  ): Promise<void> {
    await transaction
      .delete(salesWindowTicketTypes)
      .where(eq(salesWindowTicketTypes.salesWindowId, salesWindow.id));
    await transaction.insert(salesWindowTicketTypes).values(
      [...new Set(ticketTypeIds)].map((ticketTypeId) => ({
        salesWindowId: salesWindow.id,
        ticketTypeId,
        organizationId: salesWindow.organizationId,
        eventId: salesWindow.eventId,
      })),
    );
  }

  private async dtoWithin(
    transaction: DbTransaction,
    salesWindow: SalesWindowRow,
  ): Promise<SalesWindowDto> {
    const [ticketTypeRows, [codeCount], [listCount]] = await Promise.all([
      transaction
        .select({ ticketTypeId: salesWindowTicketTypes.ticketTypeId })
        .from(salesWindowTicketTypes)
        .where(eq(salesWindowTicketTypes.salesWindowId, salesWindow.id)),
      transaction
        .select({ total: count() })
        .from(accessCodes)
        .where(eq(accessCodes.salesWindowId, salesWindow.id)),
      transaction
        .select({ total: count() })
        .from(accessListEntries)
        .where(eq(accessListEntries.salesWindowId, salesWindow.id)),
    ]);
    return toSalesWindowDto(
      salesWindow,
      ticketTypeRows.map((row) => row.ticketTypeId),
      codeCount?.total ?? 0,
      listCount?.total ?? 0,
    );
  }
}

export function normalizeAccessCode(code: string): string {
  return code.trim().toUpperCase();
}

async function assertTicketTypesBelongToSession(
  transaction: DbTransaction,
  sessionId: string,
  ticketTypeIds: string[],
): Promise<void> {
  const uniqueIds = [...new Set(ticketTypeIds)];
  const found = await transaction
    .select({ id: ticketTypes.id })
    .from(ticketTypes)
    .where(and(eq(ticketTypes.sessionId, sessionId), inArray(ticketTypes.id, uniqueIds)));
  if (found.length !== uniqueIds.length) {
    throw unprocessable(
      'invalid_ticket_types',
      'Todos os tipos de ingresso precisam ser desta sessão.',
    );
  }
}
