import { Injectable } from '@nestjs/common';
import {
  currentLegalVersions,
  type ConsentPurpose,
  type ConsentRecordDto,
  type LegalStatus,
  type Me,
  type Profile,
  type RecordConsentsInput,
  type UpdateProfileInput,
} from '@meurole/contracts';
import { newId, userConsents, users } from '@meurole/db';
import { desc, eq, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict, forbidden, unprocessable } from '../../platform/errors/domain-error.js';
import { isUniqueViolation } from '../../platform/errors/postgres-errors.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';
import { maskCpf } from '../../platform/text/cpf-mask.js';

type UserRow = typeof users.$inferSelect;
type ConsentRow = typeof userConsents.$inferSelect;

const currentVersionByPurpose: Record<ConsentPurpose, string> = {
  terms_of_use: currentLegalVersions.termsOfUse,
  privacy_policy: currentLegalVersions.privacyPolicy,
  marketing: currentLegalVersions.privacyPolicy,
};

@Injectable()
export class IdentityService {
  constructor(
    private readonly db: DbService,
    private readonly dataProtection: DataProtectionService,
  ) {}

  // Garante a linha em app.users para o usuário do JWT (criada no primeiro uso).
  async ensureUser(transaction: DbTransaction, user: AuthUser): Promise<void> {
    if (!user.email) throw unprocessable('email_required', 'A conta precisa ter um e-mail.');
    const email = user.email.toLowerCase();
    await transaction
      .insert(users)
      .values({ id: user.id, email })
      .onConflictDoUpdate({
        target: users.id,
        set: { email },
        setWhere: sql`${users.email} <> ${email} and ${users.deletedAt} is null`,
      });
    const [row] = await transaction
      .select({ deletedAt: users.deletedAt })
      .from(users)
      .where(eq(users.id, user.id));
    if (row?.deletedAt) throw forbidden('account_deleted', 'Esta conta foi excluída.');
  }

  // Comprar e vender exigem os termos e a política aceitos na versão vigente.
  async assertLegalAcceptance(transaction: DbTransaction, userId: string): Promise<void> {
    const latest = await this.latestConsents(transaction, userId);
    if (this.toLegalStatus(latest).acceptanceRequired)
      throw forbidden(
        'legal_acceptance_required',
        'Aceite a versão vigente dos Termos de Uso e da Política de Privacidade para continuar.',
      );
  }

  private latestConsents(transaction: DbTransaction, userId: string) {
    return transaction
      .selectDistinctOn([userConsents.purpose])
      .from(userConsents)
      .where(eq(userConsents.userId, userId))
      .orderBy(userConsents.purpose, desc(userConsents.createdAt), desc(userConsents.id));
  }

  async getMe(user: AuthUser): Promise<Me> {
    const { userRow, latestConsents } = await this.db.transaction(
      userContext(user),
      async (transaction) => {
        const [row] = await transaction.select().from(users).where(eq(users.id, user.id));
        const latest = await this.latestConsents(transaction, user.id);
        return { userRow: row, latestConsents: latest };
      },
    );
    return {
      id: user.id,
      email: userRow?.email ?? user.email ?? '',
      profile: userRow?.fullName ? this.toProfile(userRow) : null,
      legal: this.toLegalStatus(latestConsents),
    };
  }

  // Termos e política só se aceitam na versão vigente e não se revogam por aqui:
  // quem não concorda mais encerra a conta. Marketing pode ser dado e retirado a qualquer hora.
  async recordConsents(user: AuthUser, input: RecordConsentsInput): Promise<Me> {
    const purposes = new Set(input.items.map((item) => item.purpose));
    if (purposes.size !== input.items.length)
      throw unprocessable('duplicate_consent_purpose', 'Cada finalidade aparece uma vez só.');

    for (const item of input.items) {
      if (item.purpose !== 'marketing' && !item.granted)
        throw unprocessable(
          'consent_not_revocable',
          'Os termos de uso e a política de privacidade não podem ser recusados com a conta ativa.',
        );
      if (item.version !== currentVersionByPurpose[item.purpose])
        throw conflict(
          'legal_version_outdated',
          'Os termos foram atualizados. Recarregue a página e leia a versão nova.',
        );
    }

    await this.db.transaction(userContext(user), async (transaction) => {
      await this.ensureUser(transaction, user);
      await transaction.insert(userConsents).values(
        input.items.map((item) => ({
          id: newId(),
          userId: user.id,
          purpose: item.purpose,
          version: item.version,
          granted: item.granted,
          source: input.source,
        })),
      );
    });
    return this.getMe(user);
  }

  async listConsents(user: AuthUser): Promise<ConsentRecordDto[]> {
    const rows = await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .select()
        .from(userConsents)
        .where(eq(userConsents.userId, user.id))
        .orderBy(desc(userConsents.createdAt), desc(userConsents.id)),
    );
    return rows.map((row) => ({
      purpose: row.purpose,
      version: row.version,
      granted: row.granted,
      source: row.source,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async updateProfile(user: AuthUser, input: UpdateProfileInput): Promise<Me> {
    const cpfFields = input.cpf
      ? {
          cpfEncrypted: this.dataProtection.encrypt(input.cpf),
          cpfHash: this.dataProtection.hash(input.cpf),
          cpfLastDigits: input.cpf.slice(-4),
        }
      : {};

    try {
      await this.db.transaction(userContext(user), async (transaction) => {
        await this.ensureUser(transaction, user);
        await transaction
          .update(users)
          .set({
            fullName: input.fullName,
            phone: input.phone,
            birthDate: input.birthDate,
            ...cpfFields,
          })
          .where(eq(users.id, user.id));
      });
    } catch (error) {
      if (isUniqueViolation(error, 'users_cpf_hash_unique')) {
        throw conflict('cpf_already_registered', 'Este CPF já está vinculado a outra conta.');
      }
      throw error;
    }
    return this.getMe(user);
  }

  private toLegalStatus(latestConsents: ConsentRow[]): LegalStatus {
    const grantedVersion = (purpose: ConsentPurpose) => {
      const row = latestConsents.find((consent) => consent.purpose === purpose);
      return row?.granted ? row.version : null;
    };
    const termsOfUseVersion = grantedVersion('terms_of_use');
    const privacyPolicyVersion = grantedVersion('privacy_policy');
    return {
      termsOfUseVersion,
      privacyPolicyVersion,
      marketing: grantedVersion('marketing') !== null,
      acceptanceRequired:
        termsOfUseVersion !== currentLegalVersions.termsOfUse ||
        privacyPolicyVersion !== currentLegalVersions.privacyPolicy,
    };
  }

  private toProfile(userRow: UserRow): Profile {
    return {
      fullName: userRow.fullName,
      cpfMasked: maskCpf(userRow.cpfLastDigits),
      phone: userRow.phone,
      birthDate: userRow.birthDate,
    };
  }
}
