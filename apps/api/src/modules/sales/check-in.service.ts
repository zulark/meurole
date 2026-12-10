import { timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { CheckInInput, CheckInResultDto } from '@meurole/contracts';
import { eventSessions, events, orderItems, tickets } from '@meurole/db';
import { and, eq } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { conflict, notFound, unprocessable } from '../../platform/errors/domain-error.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';
import { maskCpf } from '../../platform/text/cpf-mask.js';
import type { OrganizationAccess } from '../organizations/organization-access.js';
import { IdentityService } from '../identity/identity.service.js';
import { CODE_STEP_MS, CODE_VERSION, ticketCodeSignature } from './tickets.service.js';

// Aceita o código atual, o anterior (tela aberta na virada) e o próximo (relógio adiantado).
const ACCEPTED_STEP_DRIFT = 1;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class CheckInService {
  constructor(
    private readonly db: DbService,
    private readonly dataProtection: DataProtectionService,
    private readonly identity: IdentityService,
  ) {}

  // Libera a entrada: confere a assinatura do QR e marca o ingresso como usado numa única
  // atualização condicional, então dois leitores ao mesmo tempo nunca liberam o mesmo ingresso.
  async checkIn(
    user: AuthUser,
    access: OrganizationAccess,
    input: CheckInInput,
    now = Date.now(),
  ): Promise<CheckInResultDto> {
    const [version, ticketId, stepText, signature] = input.code.split('.');
    const step = Number(stepText);
    if (
      version !== CODE_VERSION ||
      !ticketId ||
      !UUID_PATTERN.test(ticketId) ||
      !Number.isInteger(step) ||
      !signature
    )
      throw unprocessable('invalid_ticket_code', 'Este QR não é um ingresso do MeuRolê.');

    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        await this.identity.ensureUser(transaction, user);
        const [row] = await transaction
          .select({
            ticket: tickets,
            ticketTypeName: orderItems.ticketTypeName,
            eventTitle: events.title,
            sessionStartsAt: eventSessions.startsAt,
          })
          .from(tickets)
          .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
          .innerJoin(events, eq(events.id, tickets.eventId))
          .innerJoin(eventSessions, eq(eventSessions.id, tickets.sessionId))
          .where(and(eq(tickets.id, ticketId), eq(tickets.organizationId, access.organizationId)));
        // Ingresso de outra empresa responde igual a inexistente.
        if (!row) throw notFound('ticket_not_found', 'Ingresso não encontrado nesta empresa.');

        const secret = this.dataProtection.decrypt(row.ticket.secretEncrypted);
        const expected = Buffer.from(ticketCodeSignature(secret, ticketId, step));
        const received = Buffer.from(signature);
        if (expected.length !== received.length || !timingSafeEqual(expected, received))
          throw unprocessable('invalid_ticket_code', 'Este QR não é um ingresso do MeuRolê.');
        if (Math.abs(Math.floor(now / CODE_STEP_MS) - step) > ACCEPTED_STEP_DRIFT)
          throw unprocessable(
            'ticket_code_expired',
            'QR expirado. Peça para a pessoa abrir o ingresso de novo no site.',
          );
        if (input.sessionId && row.ticket.sessionId !== input.sessionId)
          throw unprocessable('ticket_wrong_session', 'Este ingresso é de outra sessão.');
        if (row.ticket.status === 'canceled')
          throw conflict('ticket_canceled', 'Ingresso cancelado (reembolso ou evento cancelado).');
        if (row.ticket.status === 'used')
          throw conflict('ticket_already_used', 'Este ingresso já foi usado.', {
            usedAt: row.ticket.usedAt?.toISOString() ?? null,
          });

        const usedAt = new Date(now);
        const [updated] = await transaction
          .update(tickets)
          .set({ status: 'used', usedAt, checkedInBy: user.id })
          .where(and(eq(tickets.id, ticketId), eq(tickets.status, 'valid')))
          .returning({ id: tickets.id });
        if (!updated) throw conflict('ticket_already_used', 'Este ingresso já foi usado.', {});

        return {
          ticketId,
          ticketTypeName: row.ticketTypeName,
          priceVariant: row.ticket.priceVariant,
          holderName: row.ticket.holderName,
          holderCpfMasked: maskCpf(row.ticket.holderCpfLastDigits),
          event: { id: row.ticket.eventId, title: row.eventTitle },
          session: { id: row.ticket.sessionId, startsAt: row.sessionStartsAt.toISOString() },
          usedAt: usedAt.toISOString(),
        };
      },
    );
  }
}
