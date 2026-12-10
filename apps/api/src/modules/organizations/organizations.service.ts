import { Injectable } from '@nestjs/common';
import type {
  CreateOrganizationInput,
  MyOrganizationDto,
  OrganizationDto,
  UpdateOrganizationInput,
} from '@meurole/contracts';
import { newId, organizationMembers, organizations } from '@meurole/db';
import { asc, eq } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext, userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { notFound } from '../../platform/errors/domain-error.js';
import { uniqueSlug } from '../../platform/text/slug.js';
import { IdentityService } from '../identity/identity.service.js';

type OrganizationRow = typeof organizations.$inferSelect;

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly db: DbService,
    private readonly identity: IdentityService,
  ) {}

  async create(user: AuthUser, input: CreateOrganizationInput): Promise<MyOrganizationDto> {
    const organizationId = newId();
    const organization = await this.db.transaction(
      organizationContext(user, organizationId),
      async (transaction) => {
        await this.identity.ensureUser(transaction, user);
        await this.identity.assertLegalAcceptance(transaction, user.id);
        const [created] = await transaction
          .insert(organizations)
          .values({
            id: organizationId,
            name: input.name,
            slug: uniqueSlug(input.name),
            document: input.document,
            instagramHandle: input.instagramHandle ?? null,
            createdBy: user.id,
          })
          .returning();
        await transaction
          .insert(organizationMembers)
          .values({ organizationId, userId: user.id, role: 'owner' });
        return created!;
      },
    );
    return { ...toOrganizationDto(organization), role: 'owner' };
  }

  async listMine(user: AuthUser): Promise<MyOrganizationDto[]> {
    const rows = await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .select({ organization: organizations, role: organizationMembers.role })
        .from(organizationMembers)
        .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
        .where(eq(organizationMembers.userId, user.id))
        .orderBy(asc(organizations.name)),
    );
    return rows.map(({ organization, role }) => ({ ...toOrganizationDto(organization), role }));
  }

  async get(user: AuthUser, organizationId: string): Promise<OrganizationDto> {
    const organization = await this.db.transaction(
      organizationContext(user, organizationId),
      async (transaction) => {
        const [row] = await transaction
          .select()
          .from(organizations)
          .where(eq(organizations.id, organizationId));
        return row;
      },
    );
    if (!organization) throw notFound('organization_not_found', 'Empresa não encontrada.');
    return toOrganizationDto(organization);
  }

  async update(
    user: AuthUser,
    organizationId: string,
    input: UpdateOrganizationInput,
  ): Promise<OrganizationDto> {
    const organization = await this.db.transaction(
      organizationContext(user, organizationId),
      async (transaction) => {
        const [row] = await transaction
          .update(organizations)
          .set(input)
          .where(eq(organizations.id, organizationId))
          .returning();
        return row;
      },
    );
    if (!organization) throw notFound('organization_not_found', 'Empresa não encontrada.');
    return toOrganizationDto(organization);
  }
}

export function toOrganizationDto(organization: OrganizationRow): OrganizationDto {
  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    document: organization.document,
    instagramHandle: organization.instagramHandle,
    status: organization.status,
    createdAt: organization.createdAt.toISOString(),
  };
}
