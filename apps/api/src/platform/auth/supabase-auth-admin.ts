import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

// Fala com a API de administração do Supabase Auth. Só funciona com SUPABASE_SECRET_KEY,
// que fica apenas no servidor da API.
@Injectable()
export class SupabaseAuthAdmin {
  private readonly logger = new Logger(SupabaseAuthAdmin.name);

  constructor(@Inject(ENV) private readonly env: Env) {}

  get isConfigured(): boolean {
    return Boolean(this.env.SUPABASE_SECRET_KEY);
  }

  // Exclusão "suave": o Supabase apaga as identidades e embaralha e-mail e telefone, mas mantém
  // o id, que nossos pedidos ainda referenciam. Um delete definitivo quebraria essas chaves.
  async softDeleteUser(userId: string): Promise<boolean> {
    const secretKey = this.env.SUPABASE_SECRET_KEY;
    if (!secretKey) return false;
    try {
      const response = await fetch(`${this.env.SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
        method: 'DELETE',
        headers: {
          apikey: secretKey,
          authorization: `Bearer ${secretKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ should_soft_delete: true }),
      });
      if (!response.ok) {
        this.logger.error({ userId, status: response.status }, 'Supabase recusou excluir o login');
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error({ userId, error }, 'Falha ao chamar o Supabase para excluir o login');
      return false;
    }
  }
}
