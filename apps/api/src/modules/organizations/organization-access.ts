import {
  applyDecorators,
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiParam } from '@nestjs/swagger';
import type { OrganizationRole } from '@meurole/contracts';
import { organizationMembers } from '@meurole/db';
import { and, eq } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { forbidden, notFound } from '../../platform/errors/domain-error.js';
import { ApiErrorResponse } from '../../platform/http/zod.js';

export interface OrganizationAccess {
  organizationId: string;
  role: OrganizationRole;
}

export const ALL_ROLES: OrganizationRole[] = ['owner', 'admin', 'finance', 'operator'];
export const MANAGER_ROLES: OrganizationRole[] = ['owner', 'admin'];

const ORGANIZATION_ROLES_KEY = 'organization:roles';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Rotas com :organizationId declaram quais papéis podem acessá-las.
export const RequireOrganizationRole = (...roles: OrganizationRole[]) =>
  SetMetadata(ORGANIZATION_ROLES_KEY, roles);

// Rota de empresa: checa o papel e documenta :organizationId e os erros de acesso no Swagger.
export const OrganizationRoute = (...roles: OrganizationRole[]) =>
  applyDecorators(
    RequireOrganizationRole(...roles),
    ApiParam({ name: 'organizationId', schema: { type: 'string', format: 'uuid' } }),
    ApiErrorResponse(
      404,
      'Empresa não encontrada ou usuário não é membro (organization_not_found).',
    ),
    ApiErrorResponse(
      403,
      `Papel insuficiente (insufficient_role). Permitidos: ${roles.join(', ')}.`,
    ),
  );

export const CurrentOrganization = createParamDecorator(
  (_data: unknown, context: ExecutionContext): OrganizationAccess =>
    context.switchToHttp().getRequest().organizationAccess,
);

@Injectable()
export class OrganizationAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: DbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const allowedRoles = this.reflector.getAllAndOverride<OrganizationRole[] | undefined>(
      ORGANIZATION_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!allowedRoles) return true;

    const request = context.switchToHttp().getRequest();
    const user: AuthUser = request.user;
    const organizationId: unknown = request.params?.organizationId;

    // Não revela se a empresa existe para quem não é membro.
    const organizationNotFound = notFound('organization_not_found', 'Empresa não encontrada.');
    if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) {
      throw organizationNotFound;
    }

    // Só com o contexto do usuário: o tenant (app.organization_id) só é definido depois que a
    // associação está confirmada, ou nos fluxos que a criam (criar empresa, aceitar convite).
    const membership = await this.db.transaction(userContext(user), async (transaction) => {
      const [row] = await transaction
        .select({ role: organizationMembers.role })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.userId, user.id),
          ),
        );
      return row;
    });

    if (!membership) throw organizationNotFound;
    if (!allowedRoles.includes(membership.role)) {
      throw forbidden('insufficient_role', 'Seu papel na empresa não permite esta ação.');
    }

    request.organizationAccess = {
      organizationId,
      role: membership.role,
    } satisfies OrganizationAccess;
    return true;
  }
}
