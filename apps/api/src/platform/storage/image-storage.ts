import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { COVER_IMAGE_MAX_BYTES, coverImageTypes } from '@meurole/contracts';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { DomainError } from '../errors/domain-error.js';

export const IMAGE_STORAGE = Symbol('IMAGE_STORAGE');

export interface ImageStorage {
  // Grava e devolve a URL pública.
  upload(path: string, bytes: Buffer, contentType: string): Promise<string>;
  // Apaga o arquivo só se a URL for deste armazenamento e estiver dentro da pasta indicada.
  removeByUrl(url: string, requiredPathPrefix: string): Promise<void>;
}

const BUCKET = 'event-covers';

// Supabase Storage com bucket público (os fliers são públicos). Só a API escreve, com a
// SUPABASE_SECRET_KEY; o bucket é criado no primeiro envio, já com limite de tamanho e tipos.
@Injectable()
export class SupabaseImageStorage implements ImageStorage {
  private readonly logger = new Logger(SupabaseImageStorage.name);

  constructor(@Inject(ENV) private readonly env: Env) {}

  private get publicPrefix(): string {
    return `${this.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;
  }

  async upload(path: string, bytes: Buffer, contentType: string): Promise<string> {
    let response = await this.putObject(path, bytes, contentType);
    if (response.status === 400 || response.status === 404) {
      const body = await response.text();
      if (!/bucket not found/i.test(body)) throw this.failure(response.status, body);
      await this.createBucket();
      response = await this.putObject(path, bytes, contentType);
    }
    if (!response.ok) throw this.failure(response.status, await response.text());
    return this.publicPrefix + path;
  }

  async removeByUrl(url: string, requiredPathPrefix: string): Promise<void> {
    if (!url.startsWith(this.publicPrefix)) return;
    const path = url.slice(this.publicPrefix.length);
    if (!path.startsWith(requiredPathPrefix) || path.includes('..')) return;
    const response = await fetch(`${this.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: 'DELETE',
      headers: this.headers(),
    });
    if (!response.ok && response.status !== 404)
      this.logger.warn(
        { path, status: response.status },
        'Não foi possível apagar a imagem antiga',
      );
  }

  private putObject(path: string, bytes: Buffer, contentType: string): Promise<Response> {
    return fetch(`${this.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: 'POST',
      headers: {
        ...this.headers(),
        'content-type': contentType,
        // O nome do arquivo é único a cada envio, então pode ficar em cache por um ano.
        'cache-control': 'max-age=31536000',
        'x-upsert': 'false',
      },
      body: new Uint8Array(bytes),
    });
  }

  private async createBucket(): Promise<void> {
    const response = await fetch(`${this.env.SUPABASE_URL}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...this.headers(), 'content-type': 'application/json' },
      body: JSON.stringify({
        id: BUCKET,
        name: BUCKET,
        public: true,
        file_size_limit: COVER_IMAGE_MAX_BYTES,
        allowed_mime_types: coverImageTypes,
      }),
    });
    if (!response.ok && response.status !== 409) {
      const body = await response.text();
      if (!/already exists/i.test(body)) throw this.failure(response.status, body);
    }
  }

  private headers(): Record<string, string> {
    const secretKey = this.env.SUPABASE_SECRET_KEY;
    if (!secretKey)
      throw new DomainError(
        'storage_not_configured',
        'O envio de imagens não está configurado (SUPABASE_SECRET_KEY na API).',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    return { apikey: secretKey, authorization: `Bearer ${secretKey}` };
  }

  private failure(status: number, body: string): DomainError {
    this.logger.error({ status, body: body.slice(0, 300) }, 'Supabase Storage recusou o envio');
    return new DomainError(
      'storage_upload_failed',
      'Não foi possível guardar a imagem. Tente de novo.',
      HttpStatus.BAD_GATEWAY,
    );
  }
}
