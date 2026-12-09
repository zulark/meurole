import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { type Database, type DbHandle, type DbRole, DB_ROLES } from '@meurole/db';
import { sql } from 'drizzle-orm';

export const DB_HANDLE = Symbol('DB_HANDLE');

export type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface DbContext {
  role?: DbRole;
  userId?: string;
  userEmail?: string;
  organizationId?: string;
}

@Injectable()
export class DbService implements OnApplicationShutdown {
  constructor(@Inject(DB_HANDLE) private readonly handle: DbHandle) {}

  // Toda query de domínio passa por aqui: papel e tenant valem só dentro da transação,
  // o que funciona com o pooler em modo transaction.
  transaction<Result>(
    context: DbContext,
    work: (transaction: DbTransaction) => Promise<Result>,
  ): Promise<Result> {
    return this.handle.db.transaction(async (transaction) => {
      await transaction.execute(sql`
        select
          set_config('role', ${context.role ?? DB_ROLES.api}, true),
          set_config('app.user_id', ${context.userId ?? ''}, true),
          set_config('app.user_email', ${context.userEmail ?? ''}, true),
          set_config('app.organization_id', ${context.organizationId ?? ''}, true)
      `);
      return work(transaction);
    });
  }

  // Troca o tenant no meio da transação (ex.: aceitar convite e virar membro da empresa).
  async switchOrganization(transaction: DbTransaction, organizationId: string): Promise<void> {
    await transaction.execute(
      sql`select set_config('app.organization_id', ${organizationId}, true)`,
    );
  }

  async ping(): Promise<boolean> {
    try {
      await this.handle.sql`select 1`;
      return true;
    } catch {
      return false;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.handle.sql.end({ timeout: 5 });
  }
}
