import { Injectable } from '@nestjs/common';
import type { MemberDto, OrganizationRole } from '@meurole/contracts';
import { organizationMembers, users } from '@meurole/db';
import { and, asc, eq } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { forbidden, notFound, unprocessable } from '../../platform/errors/domain-error.js';
import type { OrganizationAccess } from './organization-access.js';

@Injectable()
export class MembersService {
  constructor(private readonly db: DbService) {}

  list(user: AuthUser, access: OrganizationAccess): Promise<MemberDto[]> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const rows = await transaction
          .select({
            userId: organizationMembers.userId,
            email: users.email,
            fullName: users.fullName,
            role: organizationMembers.role,
            joinedAt: organizationMembers.createdAt,
          })
          .from(organizationMembers)
          .innerJoin(users, eq(users.id, organizationMembers.userId))
          .where(eq(organizationMembers.organizationId, access.organizationId))
          .orderBy(asc(organizationMembers.createdAt));
        return rows.map((row) => ({ ...row, joinedAt: row.joinedAt.toISOString() }));
      },
    );
  }

  async updateRole(
    user: AuthUser,
    access: OrganizationAccess,
    memberUserId: string,
    newRole: OrganizationRole,
  ): Promise<void> {
    await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const currentRole = await this.lockMemberRole(
          transaction,
          access.organizationId,
          memberUserId,
        );
        const touchesOwnership = currentRole === 'owner' || newRole === 'owner';
        if (touchesOwnership && access.role !== 'owner') {
          throw forbidden(
            'owner_required',
            'Só um owner pode conceder ou retirar o papel de owner.',
          );
        }
        if (currentRole === 'owner' && newRole !== 'owner') {
          await this.ensureAnotherOwnerExists(transaction, access.organizationId, memberUserId);
        }
        await transaction
          .update(organizationMembers)
          .set({ role: newRole })
          .where(
            and(
              eq(organizationMembers.organizationId, access.organizationId),
              eq(organizationMembers.userId, memberUserId),
            ),
          );
      },
    );
  }

  async remove(user: AuthUser, access: OrganizationAccess, memberUserId: string): Promise<void> {
    const isLeaving = memberUserId === user.id;
    const isManager = access.role === 'owner' || access.role === 'admin';
    if (!isLeaving && !isManager) {
      throw forbidden('insufficient_role', 'Seu papel na empresa não permite esta ação.');
    }

    await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const currentRole = await this.lockMemberRole(
          transaction,
          access.organizationId,
          memberUserId,
        );
        if (currentRole === 'owner') {
          if (!isLeaving && access.role !== 'owner') {
            throw forbidden('owner_required', 'Só um owner pode remover outro owner.');
          }
          await this.ensureAnotherOwnerExists(transaction, access.organizationId, memberUserId);
        }
        await transaction
          .delete(organizationMembers)
          .where(
            and(
              eq(organizationMembers.organizationId, access.organizationId),
              eq(organizationMembers.userId, memberUserId),
            ),
          );
      },
    );
  }

  private async lockMemberRole(
    transaction: DbTransaction,
    organizationId: string,
    memberUserId: string,
  ): Promise<OrganizationRole> {
    const [member] = await transaction
      .select({ role: organizationMembers.role })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.userId, memberUserId),
        ),
      )
      .for('update');
    if (!member) throw notFound('member_not_found', 'Membro não encontrado.');
    return member.role;
  }

  // Trava os owners para que duas remoções simultâneas não deixem a empresa sem nenhum.
  private async ensureAnotherOwnerExists(
    transaction: DbTransaction,
    organizationId: string,
    leavingUserId: string,
  ): Promise<void> {
    const owners = await transaction
      .select({ userId: organizationMembers.userId })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.role, 'owner'),
        ),
      )
      .for('update');
    const remainingOwners = owners.filter((owner) => owner.userId !== leavingUserId);
    if (remainingOwners.length === 0) {
      throw unprocessable('last_owner', 'A empresa precisa de pelo menos um owner.');
    }
  }
}
