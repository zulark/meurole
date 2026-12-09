import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { CreatedInviteDto, CreateInviteInput, InviteDto } from '@meurole/contracts';
import { newId, organizationInvites, organizationMembers, organizations, users } from '@meurole/db';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext, userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/errors/domain-error.js';
import { IdentityService } from '../identity/identity.service.js';
import type { OrganizationAccess } from './organization-access.js';

const INVITE_VALIDITY_DAYS = 7;

type InviteRow = typeof organizationInvites.$inferSelect;

@Injectable()
export class InvitesService {
  constructor(
    private readonly db: DbService,
    private readonly identity: IdentityService,
  ) {}

  async create(
    user: AuthUser,
    access: OrganizationAccess,
    input: CreateInviteInput,
  ): Promise<CreatedInviteDto> {
    if (input.role === 'owner' && access.role !== 'owner') {
      throw forbidden('owner_required', 'Só um owner pode convidar outro owner.');
    }

    const token = randomBytes(32).toString('base64url');
    const invite = await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const [existingMember] = await transaction
          .select({ userId: organizationMembers.userId })
          .from(organizationMembers)
          .innerJoin(users, eq(users.id, organizationMembers.userId))
          .where(
            and(
              eq(organizationMembers.organizationId, access.organizationId),
              eq(users.email, input.email),
            ),
          );
        if (existingMember) {
          throw conflict('already_member', 'Esta pessoa já é membro da empresa.');
        }

        const [created] = await transaction
          .insert(organizationInvites)
          .values({
            id: newId(),
            organizationId: access.organizationId,
            email: input.email,
            role: input.role,
            tokenHash: hashToken(token),
            invitedBy: user.id,
            expiresAt: new Date(Date.now() + INVITE_VALIDITY_DAYS * 24 * 60 * 60 * 1000),
          })
          .returning();
        return created!;
      },
    );
    return { ...toInviteDto(invite), token };
  }

  listPending(user: AuthUser, access: OrganizationAccess): Promise<InviteDto[]> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const rows = await transaction
          .select()
          .from(organizationInvites)
          .where(
            and(
              eq(organizationInvites.organizationId, access.organizationId),
              isNull(organizationInvites.acceptedAt),
              gt(organizationInvites.expiresAt, new Date()),
            ),
          )
          .orderBy(asc(organizationInvites.createdAt));
        return rows.map(toInviteDto);
      },
    );
  }

  async revoke(user: AuthUser, access: OrganizationAccess, inviteId: string): Promise<void> {
    const deleted = await this.db.transaction(
      organizationContext(user, access.organizationId),
      (transaction) =>
        transaction
          .delete(organizationInvites)
          .where(
            and(
              eq(organizationInvites.id, inviteId),
              eq(organizationInvites.organizationId, access.organizationId),
              isNull(organizationInvites.acceptedAt),
            ),
          )
          .returning({ id: organizationInvites.id }),
    );
    if (deleted.length === 0) throw notFound('invite_not_found', 'Convite não encontrado.');
  }

  // O RLS só deixa o convidado enxergar convites do próprio e-mail.
  listMine(user: AuthUser): Promise<InviteDto[]> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const rows = await transaction
        .select({ invite: organizationInvites, organizationName: organizations.name })
        .from(organizationInvites)
        .leftJoin(organizations, eq(organizations.id, organizationInvites.organizationId))
        .where(
          and(
            isNull(organizationInvites.acceptedAt),
            gt(organizationInvites.expiresAt, new Date()),
          ),
        )
        .orderBy(asc(organizationInvites.createdAt));
      return rows.map(({ invite, organizationName }) => ({
        ...toInviteDto(invite),
        organizationName: organizationName ?? undefined,
      }));
    });
  }

  async accept(user: AuthUser, token: string): Promise<{ organizationId: string }> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const [invite] = await transaction
        .select()
        .from(organizationInvites)
        .where(eq(organizationInvites.tokenHash, hashToken(token)))
        .for('update');

      if (!invite) throw notFound('invite_not_found', 'Convite não encontrado para este e-mail.');
      if (invite.acceptedAt) throw conflict('invite_already_accepted', 'Convite já foi aceito.');
      if (invite.expiresAt <= new Date()) {
        throw unprocessable('invite_expired', 'Convite expirado. Peça um novo.');
      }

      await this.identity.ensureUser(transaction, user);
      await transaction
        .update(organizationInvites)
        .set({ acceptedAt: new Date() })
        .where(eq(organizationInvites.id, invite.id));

      await this.db.switchOrganization(transaction, invite.organizationId);
      await transaction
        .insert(organizationMembers)
        .values({ organizationId: invite.organizationId, userId: user.id, role: invite.role })
        .onConflictDoNothing();

      return { organizationId: invite.organizationId };
    });
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

function toInviteDto(invite: InviteRow): InviteDto {
  return {
    id: invite.id,
    organizationId: invite.organizationId,
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expiresAt.toISOString(),
    acceptedAt: invite.acceptedAt?.toISOString() ?? null,
  };
}
