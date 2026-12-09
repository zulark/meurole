import { Injectable } from '@nestjs/common';
import type { Me, Profile, UpdateProfileInput } from '@meurole/contracts';
import { users } from '@meurole/db';
import { eq, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict, unprocessable } from '../../platform/errors/domain-error.js';
import { isUniqueViolation } from '../../platform/errors/postgres-errors.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';

type UserRow = typeof users.$inferSelect;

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
        setWhere: sql`${users.email} <> ${email}`,
      });
  }

  async getMe(user: AuthUser): Promise<Me> {
    const userRow = await this.db.transaction(userContext(user), async (transaction) => {
      const [row] = await transaction.select().from(users).where(eq(users.id, user.id));
      return row;
    });
    return {
      id: user.id,
      email: userRow?.email ?? user.email ?? '',
      profile: userRow?.fullName ? this.toProfile(userRow) : null,
    };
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

  private toProfile(userRow: UserRow): Profile {
    return {
      fullName: userRow.fullName,
      cpfMasked: userRow.cpfLastDigits ? maskCpf(userRow.cpfLastDigits) : null,
      phone: userRow.phone,
      birthDate: userRow.birthDate,
    };
  }
}

function maskCpf(lastFourDigits: string): string {
  return `***.***.*${lastFourDigits.slice(0, 2)}-${lastFourDigits.slice(2)}`;
}
